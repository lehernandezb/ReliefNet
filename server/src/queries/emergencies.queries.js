import { pool } from '../db.js';

export async function listEmergencies({ includeResolved = false } = {}) {
  const [rows] = await pool.query(
    `SELECT e.*,
            (SELECT COUNT(*) FROM Help_Request h
              WHERE h.Emergency_ID = e.Emergency_ID AND h.Status = 'Open') AS Open_Requests,
            (SELECT COUNT(*) FROM Dispatch_Assignment d
              WHERE d.Emergency_ID = e.Emergency_ID) AS Assignments
     FROM   Emergency e
     WHERE  ? OR e.Status <> 'Resolved'
     ORDER BY FIELD(e.Priority, 'Critical', 'High', 'Medium', 'Low'), e.Start_Time DESC`,
    [includeResolved]
  );
  return rows;
}

export async function getEmergency(id) {
  const [rows] = await pool.query('SELECT * FROM Emergency WHERE Emergency_ID = ?', [id]);
  return rows[0];
}

export async function getZones(emergencyId) {
  const [rows] = await pool.query(
    'SELECT * FROM Evacuation_Zone WHERE Emergency_ID = ? ORDER BY Zone_No',
    [emergencyId]
  );
  return rows;
}

export async function getStatusUpdates(emergencyId) {
  const [rows] = await pool.query(
    `SELECT su.Update_Seq, su.New_Status, su.Notes, su.Time_Stamp,
            CONCAT(p.First_Name, ' ', p.Last_Name) AS Posted_By
     FROM   Status_Update su
     LEFT JOIN System_User u ON u.User_ID = su.Dispatcher_ID
     LEFT JOIN Person p      ON p.Person_ID = u.Person_ID
     WHERE  su.Emergency_ID = ?
     ORDER BY su.Update_Seq DESC`,
    [emergencyId]
  );
  return rows;
}

export async function createEmergency({ name, type, priority, location, latitude, longitude }) {
  const [result] = await pool.query(
    `INSERT INTO Emergency (Name, Type, Priority, Location, Latitude, Longitude)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name, type, priority || 'Medium', location || null, latitude === '' ? null : latitude ?? null, longitude === '' ? null : longitude ?? null]
  );
  return result.insertId;
}

/** Edit an emergency's details. Only the fields that were sent change; Status is changed through status updates. */
export async function updateEmergency(id, { name, type, priority, location, latitude, longitude }) {
  const fields = { Name: name, Type: type, Priority: priority, Location: location, Latitude: latitude, Longitude: longitude };
  const sets = Object.entries(fields).filter(([, value]) => value !== undefined);

  if (sets.length === 0) {
    const [rows] = await pool.query('SELECT 1 FROM Emergency WHERE Emergency_ID = ?', [id]);
    return rows.length > 0;
  }

  const [result] = await pool.query(
    `UPDATE Emergency SET ${sets.map(([col]) => `${col} = ?`).join(', ')} WHERE Emergency_ID = ?`,
    [...sets.map(([, value]) => (value === '' ? null : value)), id]
  );
  return result.affectedRows > 0;
}

/**
 * Weak entity insert: Update_Seq is the next number for THIS emergency.
 * Must run inside a transaction (FOR UPDATE locks the rows so two
 * dispatchers can't grab the same sequence number).
 */
export async function addStatusUpdate(conn, { emergencyId, newStatus, notes, dispatcherId }) {
  const [[{ nextSeq }]] = await conn.query(
    `SELECT COALESCE(MAX(Update_Seq), 0) + 1 AS nextSeq
     FROM   Status_Update WHERE Emergency_ID = ? FOR UPDATE`,
    [emergencyId]
  );
  await conn.query(
    `INSERT INTO Status_Update (Emergency_ID, Update_Seq, New_Status, Notes, Dispatcher_ID)
     VALUES (?, ?, ?, ?, ?)`,
    [emergencyId, nextSeq, newStatus, notes || null, dispatcherId]
  );
  return nextSeq;
}

/**
 * Weak entity insert: Zone_No is the next number for THIS emergency
 */
export async function addZone(conn, { emergencyId, name, status, estPopulation}) {
  const [[{ nextNo }]] = await conn.query(
    `SELECT COALESCE(MAX(Zone_No), 0) +1 AS nextNo
     FROM Evacuation_Zone WHERE Emergency_ID = ? FOR UPDATE`,
     [emergencyId]
  );
  await conn.query(
    `INSERT INTO Evacuation_Zone (Emergency_ID, Zone_No, Name, Status, Est_Population)
     VALUES (?, ?, ?, ?, ?)`,
     [emergencyId, nextNo, name, status || 'Advisory', estPopulation ?? null]
  );
  return nextNo;
}

/** Lock one zone so a comparison can be made with its old status before updating */
export async function getZoneForUpdate(conn, emergencyId, zoneNo) {
  const [rows] = await conn.query(
    'SELECT * FROM Evacuation_Zone WHERE Emergency_ID = ? AND Zone_No = ? FOR UPDATE',
    [emergencyId, zoneNo]
  );
  return rows[0];
}

/** Partial update: fields left undefined keep their current value */
export async function updateZone(conn, emergencyId, zoneNo, { name, status, estPopulation }) {
  await conn.query(
    `UPDATE Evacuation_Zone
     SET    Name = COALESCE(?, Name),
            Status = COALESCE(?, Status),
            Est_Population = COALESCE(?, Est_Population)
     WHERE  Emergency_ID = ? AND Zone_No = ?`,
    [name ?? null, status ?? null, estPopulation ?? null, emergencyId, zoneNo]
  );
}

/** Keep Emergency.Status in sync when an update uses one of its enum values */
export async function setEmergencyStatus(conn, emergencyId, status) {
  await conn.query(
    `UPDATE Emergency
     SET    Status = ?, End_Time = IF(? = 'Resolved', NOW(), NULL)
     WHERE  Emergency_ID = ?`,
    [status, status, emergencyId]
  );
}
