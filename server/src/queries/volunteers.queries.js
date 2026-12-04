import { pool } from '../db.js';

/** Every volunteer with their emergencies (one string) and how many resources they own */
export async function listVolunteers() {
  const [rows] = await pool.query(
    `SELECT v.Person_ID,
            CONCAT(p.First_Name, ' ', p.Last_Name) AS Name,
            p.Phone, p.Email,
            v.Availability, v.Has_Vehicle, v.Skills, v.Evac_Status, v.Owner_ID,
            GROUP_CONCAT(e.Name ORDER BY e.Name SEPARATOR ', ') AS Emergencies,
            (SELECT COUNT(*) FROM Resource r WHERE r.Owner_ID = v.Owner_ID) AS Resources
     FROM      Volunteer v
     JOIN      Person p               ON p.Person_ID    = v.Person_ID
     LEFT JOIN Volunteer_Emergency ve ON ve.Person_ID   = v.Person_ID
     LEFT JOIN Emergency e            ON e.Emergency_ID = ve.Emergency_ID
     GROUP BY  v.Person_ID
     ORDER BY  p.Last_Name, p.First_Name`
  );
  return rows;
}

/**
 * Person (superclass) -> Resource_Owner (union category) -> Volunteer (subclass).
 * Run inside withTransaction so a failure part-way leaves nothing behind.
 */
export async function createVolunteer(conn, { firstName, lastName, phone, email, skills, hasVehicle, availability }) {
  const [person] = await conn.query(
    'INSERT INTO Person (First_Name, Last_Name, Phone, Email) VALUES (?, ?, ?, ?)',
    [firstName, lastName, phone || null, email || null]
  );
  const [owner] = await conn.query('INSERT INTO Resource_Owner () VALUES ()');
  await conn.query(
    `INSERT INTO Volunteer (Person_ID, Availability, Has_Vehicle, Skills, Owner_ID)
     VALUES (?, ?, ?, ?, ?)`,
    [person.insertId, availability ?? true, hasVehicle ?? false, skills || null, owner.insertId]
  );
  return person.insertId;
}

/** Only update the fields that were sent. Returns false if no such volunteer. */
export async function updateVolunteer(personId, { availability, skills, hasVehicle, evacStatus }) {
  const fields = { Availability: availability, Skills: skills, Has_Vehicle: hasVehicle, Evac_Status: evacStatus };
  const sets = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (sets.length === 0) return true;

  const [result] = await pool.query(
    `UPDATE Volunteer SET ${sets.map(([col]) => `${col} = ?`).join(', ')} WHERE Person_ID = ?`,
    [...sets.map(([, value]) => value), personId]
  );
  return result.affectedRows > 0;
}

/** M:N insert. A duplicate hits the (Person_ID, Emergency_ID) primary key -> 409 via errorHandler */
export async function assignToEmergency(personId, emergencyId) {
  await pool.query(
    'INSERT INTO Volunteer_Emergency (Person_ID, Emergency_ID) VALUES (?, ?)',
    [personId, emergencyId]
  );
}

export async function unassignFromEmergency(personId, emergencyId) {
  const [result] = await pool.query(
    'DELETE FROM Volunteer_Emergency WHERE Person_ID = ? AND Emergency_ID = ?',
    [personId, emergencyId]
  );
  return result.affectedRows > 0;
}
