import { pool } from '../db.js';

export async function listVictims({ emergencyId } = {}) {
  const params = [];
  let where = '';
  if (emergencyId) {
    where = 'WHERE v.Emergency_ID = ?';
    params.push(emergencyId);
  }
  const [rows] = await pool.query(
    `SELECT v.Person_ID,
            CONCAT(p.First_Name, ' ', p.Last_Name) AS Name,
            p.DOB, p.Phone,
            v.Evac_Status, v.Last_Known_Loc,
            v.Emergency_ID, e.Name AS Emergency_Name,
            v.Zone_No,      z.Name AS Zone_Name,
            v.Facility_ID,  f.Name AS Facility_Name
     FROM      Victim v
     JOIN      Person p           ON p.Person_ID    = v.Person_ID
     LEFT JOIN Emergency e        ON e.Emergency_ID = v.Emergency_ID
     LEFT JOIN Evacuation_Zone z  ON z.Emergency_ID = v.Emergency_ID AND z.Zone_No = v.Zone_No
     LEFT JOIN Facility f         ON f.Facility_ID  = v.Facility_ID
     ${where}
     ORDER BY FIELD(v.Evac_Status, 'Missing', 'Located', 'Evacuated', 'Admitted'), p.Last_Name, p.First_Name`,
    params
  );
  return rows;
}

/** Brand-new person who is a victim: Person (superclass) -> Victim (subclass). Run in withTransaction. */
export async function createVictim(conn, { firstName, lastName, dob, phone, address, ...victim }) {
  const [person] = await conn.query(
    'INSERT INTO Person (First_Name, Last_Name, DOB, Phone, Address) VALUES (?, ?, ?, ?, ?)',
    [firstName, lastName, dob || null, phone || null, address || null]
  );
  await insertVictimRow(conn, person.insertId, victim);
  return person.insertId;
}

// Overlapping specialization: an existing person (e.g. a volunteer) becomes a victim too
export async function makeExistingPersonVictim(personId, victim) {
  await insertVictimRow(pool, personId, victim);
}

async function insertVictimRow(db, personId, { evacStatus, lastKnownLoc, emergencyId, zoneNo }) {
  await db.query(
    `INSERT INTO Victim (Person_ID, Evac_Status, Last_Known_Loc, Emergency_ID, Zone_No)
     VALUES (?, ?, ?, ?, ?)`,
    [personId, evacStatus || 'Missing', lastKnownLoc || null, emergencyId || null, zoneNo || null]
  );
}

export async function updateVictim(personId, { evacStatus, lastKnownLoc, emergencyId, zoneNo }) {
  const fields = { Evac_Status: evacStatus, Last_Known_Loc: lastKnownLoc, Emergency_ID: emergencyId, Zone_No: zoneNo };
  const sets = Object.entries(fields).filter(([, value]) => value !== undefined);

  if (sets.length === 0) {
    const [rows] = await pool.query('SELECT 1 FROM Victim WHERE Person_ID = ?', [personId]);
    return rows.length > 0;
  }

  const [result] = await pool.query(
    `UPDATE Victim SET ${sets.map(([col]) => `${col} = ?`).join(', ')} WHERE Person_ID = ?`,
    [...sets.map(([, value]) => value), personId]
  );
  return result.affectedRows > 0;
}

export async function admitVictim(conn, personId, facilityId) {
  const [[victim]] = await conn.query(
    'SELECT Facility_ID FROM Victim WHERE Person_ID = ? FOR UPDATE',
    [personId]
  );
  if (!victim) return null;
  const oldFacilityId = victim.Facility_ID;
  if (oldFacilityId === facilityId) return { error: 'Victim is already admitted to that facility' };

  // Lock facilities in ID order so two opposite moves can't deadlock
  const ids = oldFacilityId ? [oldFacilityId, facilityId] : [facilityId];
  const [facilities] = await conn.query(
    'SELECT Facility_ID, Max_Capacity, Current_Occupancy FROM Facility WHERE Facility_ID IN (?) ORDER BY Facility_ID FOR UPDATE',
    [ids]
  );
  const target = facilities.find((f) => f.Facility_ID === facilityId);
  if (!target) return { error: 'Facility not found', status: 404 };
  if (target.Current_Occupancy >= target.Max_Capacity) return { error: 'Facility is full' };

  if (oldFacilityId) {
    await conn.query('UPDATE Facility SET Current_Occupancy = Current_Occupancy - 1 WHERE Facility_ID = ?', [oldFacilityId]);
  }
  await conn.query('UPDATE Facility SET Current_Occupancy = Current_Occupancy + 1 WHERE Facility_ID = ?', [facilityId]);
  await conn.query(
    "UPDATE Victim SET Facility_ID = ?, Evac_Status = 'Admitted' WHERE Person_ID = ?",
    [facilityId, personId]
  );
  return { oldFacilityId, facilityId };
}

export async function dischargeVictim(conn, personId) {
  const [[victim]] = await conn.query(
    'SELECT Facility_ID FROM Victim WHERE Person_ID = ? FOR UPDATE',
    [personId]
  );
  if (!victim) return null;
  if (!victim.Facility_ID) return { error: 'Victim is not admitted to a facility' };

  // Occupancy can also be changed by hand (PATCH /facilities/:id/occupancy). If it was lowered
  // to 0, -1 would break the CHECK constraint, so give a clear message instead.
  const [[facility]] = await conn.query(
    'SELECT Current_Occupancy FROM Facility WHERE Facility_ID = ? FOR UPDATE',
    [victim.Facility_ID]
  );
  if (facility && facility.Current_Occupancy <= 0) {
    return { error: 'Facility occupancy is already 0; fix the occupancy count before discharging' };
  }

  await conn.query('UPDATE Facility SET Current_Occupancy = Current_Occupancy - 1 WHERE Facility_ID = ?', [victim.Facility_ID]);
  await conn.query(
    "UPDATE Victim SET Facility_ID = NULL, Evac_Status = 'Evacuated' WHERE Person_ID = ?",
    [personId]
  );
  return { facilityId: victim.Facility_ID };
}

/** Victim.Emergency_ID has no FK of its own (only the composite one to the zone), so check it here. */
export async function emergencyExists(emergencyId) {
  const [rows] = await pool.query('SELECT 1 FROM Emergency WHERE Emergency_ID = ?', [emergencyId]);
  return rows.length > 0;
}

export async function getVictimStatus(personId) {
  const [rows] = await pool.query('SELECT Evac_Status FROM Victim WHERE Person_ID = ?', [personId]);
  return rows[0]?.Evac_Status ?? null;
}
