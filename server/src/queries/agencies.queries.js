import { pool } from '../db.js';

export async function listAgencies() {
  const [rows] = await pool.query(
    `SELECT a.*,
            (SELECT COUNT(*) FROM Responder r     WHERE r.Agency_ID = a.Agency_ID) AS Responders,
            (SELECT COUNT(*) FROM Response_Team t WHERE t.Agency_ID = a.Agency_ID) AS Teams,
            (SELECT COUNT(*) FROM Resource res    WHERE res.Owner_ID = a.Owner_ID) AS Resources
     FROM   Agency a
     ORDER BY a.Name`
  );
  return rows;
}

/** Union category insert: new Resource_Owner first, then Agency pointing at it (transaction) */
export async function createAgency(conn, { name, type, contact }) {
  const [owner] = await conn.query('INSERT INTO Resource_Owner () VALUES ()');
  const [result] = await conn.query(
    'INSERT INTO Agency (Name, Type, Contact, Owner_ID) VALUES (?, ?, ?, ?)',
    [name, type || null, contact || null, owner.insertId]
  );
  return result.insertId;
}

/** Partial update: only the fields provided are changed */
export async function updateAgency(agencyId, { name, type, contact }) {
  const sets = [];
  const params = [];
  if (name !== undefined)    { sets.push('Name = ?');    params.push(name); }
  if (type !== undefined)    { sets.push('Type = ?');    params.push(type || null); }
  if (contact !== undefined) { sets.push('Contact = ?'); params.push(contact || null); }
  if (sets.length === 0) return null; // nothing to update

  const [result] = await pool.query(
    `UPDATE Agency SET ${sets.join(', ')} WHERE Agency_ID = ?`,
    [...params, agencyId]
  );
  return result.affectedRows > 0;
}

/**
 * Owner_ID plus the counts that block a delete. Teams and dispatchers reference the agency
 * with no ON DELETE rule (RESTRICT), and resources reference its Resource_Owner row.
 * FOR UPDATE locks the agency row until the transaction ends. Call in a transaction.
 */
export async function getAgencyDependents(conn, agencyId) {
  const [[row]] = await conn.query(
    `SELECT a.Owner_ID,
            (SELECT COUNT(*) FROM Response_Team t WHERE t.Agency_ID = a.Agency_ID) AS Teams,
            (SELECT COUNT(*) FROM Dispatcher d    WHERE d.Agency_ID = a.Agency_ID) AS Dispatchers,
            (SELECT COUNT(*) FROM Resource res    WHERE res.Owner_ID = a.Owner_ID) AS Resources
     FROM Agency a
     WHERE a.Agency_ID = ?
     FOR UPDATE`,
    [agencyId]
  );
  return row; // undefined if the agency doesn't exist
}

/** Delete the Agency first (it points at Resource_Owner), then the owner row. Call in a transaction. */
export async function deleteAgency(conn, agencyId, ownerId) {
  await conn.query('DELETE FROM Agency WHERE Agency_ID = ?', [agencyId]);
  await conn.query('DELETE FROM Resource_Owner WHERE Owner_ID = ?', [ownerId]);
}
