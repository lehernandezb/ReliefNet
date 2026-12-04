import { pool } from '../db.js';

export async function listTeams() {
  const [rows] = await pool.query(
    `SELECT t.*, a.Name AS Agency_Name,
            CONCAT(p.First_Name, ' ', p.Last_Name) AS Leader_Name,
            (SELECT COUNT(*) FROM Team_Member m WHERE m.Team_ID = t.Team_ID) AS Member_Count
     FROM   Response_Team t
     JOIN   Agency a       ON a.Agency_ID = t.Agency_ID
     LEFT JOIN Person p    ON p.Person_ID = t.Leader_ID
     ORDER BY t.Team_Name`
  );
  return rows;
}

export async function createTeam({ teamName, specialty, agencyId, location, latitude, longitude, size }) {
  const [result] = await pool.query(
    `INSERT INTO Response_Team (Team_Name, Specialty, Agency_ID, Location, Latitude, Longitude, Size)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [teamName, specialty || null, agencyId, location || null, latitude ?? null, longitude ?? null, size ?? null]
  );
  return result.insertId;
}

/** Lock the team and count its active assignments (call inside a transaction) */
export async function getTeamForUpdate(conn, teamId) {
  const [rows] = await conn.query(
    `SELECT t.Team_ID, t.Status,
            (SELECT COUNT(*) FROM Dispatch_Assignment da
              WHERE da.Team_ID = t.Team_ID
                AND da.Status IN ('Assigned', 'En Route', 'On Scene')) AS Active_Assignments
     FROM   Response_Team t
     WHERE  t.Team_ID = ? FOR UPDATE`,
    [teamId]
  );
  return rows[0];
}

/** Partial update: fields left undefined keep their current value */
export async function updateTeam(conn, teamId, { teamName, specialty, status, location, latitude, longitude, size }) {
  await conn.query(
    `UPDATE Response_Team
     SET    Team_Name = COALESCE(?, Team_Name),
            Specialty = COALESCE(?, Specialty),
            Status    = COALESCE(?, Status),
            Location  = COALESCE(?, Location),
            Latitude  = COALESCE(?, Latitude),
            Longitude = COALESCE(?, Longitude),
            Size      = COALESCE(?, Size)
     WHERE  Team_ID = ?`,
    [teamName ?? null, specialty ?? null, status ?? null, location ?? null,
     latitude ?? null, longitude ?? null, size ?? null, teamId]
  );
}

export async function listMembers(teamId) {
  const [rows] = await pool.query(
    `SELECT r.Person_ID, p.First_Name, p.Last_Name, r.Rank_Title, r.Certification,
            (t.Leader_ID = r.Person_ID) AS Is_Leader
     FROM   Team_Member tm
     JOIN   Responder r     ON r.Person_ID = tm.Person_ID
     JOIN   Person p        ON p.Person_ID = r.Person_ID
     JOIN   Response_Team t ON t.Team_ID = tm.Team_ID
     WHERE  tm.Team_ID = ?
     ORDER BY Is_Leader DESC, p.Last_Name`,
    [teamId]
  );
  return rows;
}

/** Lock the team row and read its current leader and agency (call inside a transaction) */
export async function lockTeam(conn, teamId) {
  const [rows] = await conn.query(
    'SELECT Team_ID, Leader_ID, Agency_ID FROM Response_Team WHERE Team_ID = ? FOR UPDATE',
    [teamId]
  );
  return rows[0];
}

/** The responder's agency, to check they can join a team (undefined if not a responder) */
export async function getResponder(conn, personId) {
  const [rows] = await conn.query(
    'SELECT Person_ID, Agency_ID FROM Responder WHERE Person_ID = ?',
    [personId]
  );
  return rows[0];
}

export async function addMember(conn, teamId, personId) {
  await conn.query('INSERT INTO Team_Member (Person_ID, Team_ID) VALUES (?, ?)', [personId, teamId]);
}

export async function removeMember(conn, teamId, personId) {
  const [result] = await conn.query(
    'DELETE FROM Team_Member WHERE Team_ID = ? AND Person_ID = ?',
    [teamId, personId]
  );
  return result.affectedRows;
}

/** A leader must be a member: add them (if needed), then set Leader_ID (call inside a transaction) */
export async function setLeader(conn, teamId, personId) {
  await conn.query('INSERT IGNORE INTO Team_Member (Person_ID, Team_ID) VALUES (?, ?)', [personId, teamId]);
  await conn.query('UPDATE Response_Team SET Leader_ID = ? WHERE Team_ID = ?', [personId, teamId]);
}
