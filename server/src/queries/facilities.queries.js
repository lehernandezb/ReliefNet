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

// TODO: createFacility (Facility + Shelter|Hospital in a transaction, like createResource)
