import { pool } from '../db.js';

/** Facilities with subtype (Shelter | Hospital) and spaces left */
export async function listFacilities() {
  const [rows] = await pool.query(
    `SELECT f.*,
            CASE WHEN s.Facility_ID IS NOT NULL THEN 'Shelter' ELSE 'Hospital' END AS Kind,
            f.Max_Capacity - f.Current_Occupancy AS Spaces_Left,
            s.Is_Accessible, s.Has_Food, s.Pet_Friendly,
            h.ER_Wait_Time, h.Beds_Available
     FROM   Facility f
     LEFT JOIN Shelter s  ON s.Facility_ID = f.Facility_ID
     LEFT JOIN Hospital h ON h.Facility_ID = f.Facility_ID
     ORDER BY Kind, f.Name`
  );
  return rows;
}

/**
 * Change occupancy by +/- n. Run inside withTransaction. The CHECK constraint rejects going
 * over Max_Capacity. Occupancy can't drop below the victims admitted there, or discharging
 * them later would push it negative. Returns null if the facility doesn't exist.
 */
export async function adjustOccupancy(conn, facilityId, delta) {
  const [[facility]] = await conn.query(
    'SELECT Current_Occupancy FROM Facility WHERE Facility_ID = ? FOR UPDATE',
    [facilityId]
  );
  if (!facility) return null;

  const [[{ admitted }]] = await conn.query(
    'SELECT COUNT(*) AS admitted FROM Victim WHERE Facility_ID = ?',
    [facilityId]
  );
  if (facility.Current_Occupancy + delta < admitted) {
    return { error: `Occupancy can't go below the ${admitted} victim(s) admitted here; discharge them instead` };
  }

  await conn.query(
    'UPDATE Facility SET Current_Occupancy = Current_Occupancy + ? WHERE Facility_ID = ?',
    [delta, facilityId]
  );
  return {};
}

/** Facility (superclass) + exactly one of Shelter | Hospital (disjoint). Run inside withTransaction. */
export async function createFacility(conn, {
  name, address, maxCapacity, currentOccupancy, staffNumber,
  emergencyId, zoneNo, kind, shelter, hospital,
}) {
  const [result] = await conn.query(
    `INSERT INTO Facility
       (Name, Address, Max_Capacity, Current_Occupancy, Staff_Number, Emergency_ID, Zone_No)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, address || null, maxCapacity ?? null, currentOccupancy ?? 0,
     staffNumber ?? null, emergencyId ?? null, zoneNo ?? null]
  );
  const id = result.insertId;
  if (kind === 'Shelter') {
    await conn.query(
      `INSERT INTO Shelter (Facility_ID, Is_Accessible, Has_Food, Pet_Friendly)
       VALUES (?, ?, ?, ?)`,
      [id, !!shelter?.isAccessible, !!shelter?.hasFood, !!shelter?.petFriendly]
    );
  } else {
    await conn.query(
      `INSERT INTO Hospital (Facility_ID, ER_Wait_Time, Beds_Available)
       VALUES (?, ?, ?)`,
      [id, hospital?.erWaitTime ?? null, hospital?.bedsAvailable ?? null]
    );
  }
  return id;
}

/** Is (emergencyId, zoneNo) a real evacuation zone? (composite key of the weak entity) */
export async function zoneExists(emergencyId, zoneNo) {
  const [rows] = await pool.query(
    'SELECT 1 FROM Evacuation_Zone WHERE Emergency_ID = ? AND Zone_No = ?',
    [emergencyId, zoneNo]
  );
  return rows.length > 0;
}

export async function updateHospital(facilityId, { erWaitTime, bedsAvailable }) {
  const sets = [];
  const params = [];
  if (erWaitTime !== undefined) { sets.push('ER_Wait_Time = ?'); params.push(erWaitTime); }
  if (bedsAvailable !== undefined) { sets.push('Beds_Available = ?'); params.push(bedsAvailable); }
  if (sets.length === 0) return null; // nothing to update

  const [result] = await pool.query(
    `UPDATE Hospital SET ${sets.join(', ')} WHERE Facility_ID = ?`,
    [...params, facilityId]
  );
  return result.affectedRows > 0;
}
