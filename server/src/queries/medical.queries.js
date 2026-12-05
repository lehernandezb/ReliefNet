import { pool } from '../db.js';

/** A person's medical records, newest first, with the name of the facility holding each one */
export async function listMedical(personId) {
  const [rows] = await pool.query(
    `SELECT m.Info_Number, m.Medical_Condition, m.Allergy, m.Medication, m.Mobility_Needs,
            m.Facility_ID, f.Name AS Facility_Name
     FROM      Medical_Info m
     LEFT JOIN Facility f ON f.Facility_ID = m.Facility_ID
     WHERE     m.Person_ID = ?
     ORDER BY  m.Info_Number DESC`,
    [personId]
  );
  return rows;
}

/**
 * Weak entity insert: Info_Number is the next number for THIS person (1, 2, 3, ... per person).
 * Run inside withTransaction.
 * Returns null if the person doesn't exist.
 */
export async function addMedical(conn, personId, { medicalCondition, allergy, medication, mobilityNeeds }) {
  // Lock the owner row first. This makes two dispatchers adding a record for the same
  // person take turns, even when the person has no records yet (MAX() has no rows to lock then).
  const [[person]] = await conn.query('SELECT Person_ID FROM Person WHERE Person_ID = ? FOR UPDATE', [personId]);
  if (!person) return null;

  const [[{ nextNo }]] = await conn.query(
    `SELECT COALESCE(MAX(Info_Number), 0) + 1 AS nextNo
     FROM   Medical_Info WHERE Person_ID = ? FOR UPDATE`,
    [personId]
  );

  // The record is held by the facility the person is currently admitted to (if any)
  const [[victim]] = await conn.query('SELECT Facility_ID FROM Victim WHERE Person_ID = ?', [personId]);

  await conn.query(
    `INSERT INTO Medical_Info (Person_ID, Info_Number, Medical_Condition, Allergy, Medication, Mobility_Needs, Facility_ID)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [personId, nextNo, medicalCondition || null, allergy || null, medication || null, mobilityNeeds || null, victim?.Facility_ID ?? null]
  );
  return nextNo;
}

export async function deleteMedical(personId, infoNumber) {
  const [result] = await pool.query(
    'DELETE FROM Medical_Info WHERE Person_ID = ? AND Info_Number = ?',
    [personId, infoNumber]
  );
  return result.affectedRows > 0;
}
