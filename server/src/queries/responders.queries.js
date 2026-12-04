import { pool } from '../db.js';

export async function listResponders() {
  const [rows] = await pool.query(
    `SELECT r.Person_ID, p.First_Name, p.Last_Name, p.Phone, p.Email,
            r.Certification, r.Rank_Title, a.Name AS Agency_Name,
            GROUP_CONCAT(t.Team_Name ORDER BY t.Team_Name SEPARATOR ', ') AS Teams
     FROM   Responder r
     JOIN   Person p             ON p.Person_ID = r.Person_ID
     LEFT JOIN Agency a          ON a.Agency_ID = r.Agency_ID
     LEFT JOIN Team_Member tm    ON tm.Person_ID = r.Person_ID
     LEFT JOIN Response_Team t   ON t.Team_ID = tm.Team_ID
     GROUP BY r.Person_ID
     ORDER BY p.Last_Name, p.First_Name`
  );
  return rows;
}

/** Specialization insert: Person first, then Responder with the same ID (transaction) */
export async function createResponder(conn, { firstName, lastName, phone, email, certification, rankTitle, agencyId }) {
  const [person] = await conn.query(
    'INSERT INTO Person (First_Name, Last_Name, Phone, Email) VALUES (?, ?, ?, ?)',
    [firstName, lastName, phone || null, email || null]
  );
  await conn.query(
    'INSERT INTO Responder (Person_ID, Certification, Rank_Title, Agency_ID) VALUES (?, ?, ?, ?)',
    [person.insertId, certification || null, rankTitle || null, agencyId]
  );
  return person.insertId;
}
