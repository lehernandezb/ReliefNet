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

/** Change occupancy by +/- n. The CHECK constraint rejects going over Max_Capacity. */
export async function adjustOccupancy(facilityId, delta) {
  const [result] = await pool.query(
    'UPDATE Facility SET Current_Occupancy = Current_Occupancy + ? WHERE Facility_ID = ?',
    [delta, facilityId]
  );
  return result.affectedRows > 0;
}

// TODO: createFacility (Facility + Shelter|Hospital in a transaction, like createResource)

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