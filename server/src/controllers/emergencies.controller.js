import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/emergencies.queries.js';
import { listAssignments } from '../queries/dispatch.queries.js';

const EMERGENCY_STATUSES = ['Active', 'Contained', 'Resolved'];

export async function list(req, res) {
  res.json(await q.listEmergencies({ includeResolved: req.query.all === 'true' }));
}

/** One emergency with its zones, timeline and assignments */
export async function getOne(req, res) {
  const id = Number(req.params.id);
  const emergency = await q.getEmergency(id);
  if (!emergency) throw new HttpError(404, 'Emergency not found');

  const [zones, updates, assignments] = await Promise.all([
    q.getZones(id),
    q.getStatusUpdates(id),
    listAssignments({ emergencyId: id }),
  ]);
  res.json({ ...emergency, zones, updates, assignments });
}

const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

/** Shared checks for create and edit. Only checks the fields that were sent. */
function checkEmergencyFields({ name, type, priority, latitude, longitude }) {
  if (name !== undefined && !String(name).trim()) throw new HttpError(400, 'Name cannot be empty');
  if (type !== undefined && !String(type).trim()) throw new HttpError(400, 'Type cannot be empty');
  if (priority !== undefined && !PRIORITIES.includes(priority)) {
    throw new HttpError(400, `Priority must be one of: ${PRIORITIES.join(', ')}`);
  }
  const inRange = (v, max) => v === undefined || v === null || v === '' || (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= max);
  if (!inRange(latitude, 90)) throw new HttpError(400, 'Latitude must be between -90 and 90');
  if (!inRange(longitude, 180)) throw new HttpError(400, 'Longitude must be between -180 and 180');
}

export async function create(req, res) {
  const { name, type } = req.body;
  if (!name || !type) throw new HttpError(400, 'Name and type are required');
  checkEmergencyFields(req.body);
  const id = await q.createEmergency(req.body);
  res.status(201).json({ Emergency_ID: id });
}

export async function update(req, res) {
  const id = Number(req.params.id);
  if (req.body.status !== undefined) {
    throw new HttpError(400, 'Change the status by posting a status update, so it appears in the timeline');
  }
  checkEmergencyFields(req.body);
  const ok = await q.updateEmergency(id, req.body);
  if (!ok) throw new HttpError(404, 'Emergency not found');
  res.json({ ok: true });
}

/** Dispatcher posts a status update; optionally changes the emergency's status too */
export async function addUpdate(req, res) {
  const emergencyId = Number(req.params.id);
  const { newStatus, notes } = req.body;
  if (!newStatus) throw new HttpError(400, 'newStatus is required');
  if (!(await q.getEmergency(emergencyId))) throw new HttpError(404, 'Emergency not found');

  const seq = await withTransaction(async (conn) => {
    const s = await q.addStatusUpdate(conn, {
      emergencyId, newStatus, notes, dispatcherId: req.user.userId,
    });
    if (EMERGENCY_STATUSES.includes(newStatus)) {
      await q.setEmergencyStatus(conn, emergencyId, newStatus);
    }
    return s;
  });
  res.status(201).json({ Emergency_ID: emergencyId, Update_Seq: seq });
}

const ZONE_STATUSES = ['Advisory', 'Mandatory', 'Cleared'];

function checkZoneBody({ status, estPopulation }) {
  if (status !== undefined && !ZONE_STATUSES.includes(status)) {
    throw new HttpError(400, 'status must be Advisory, Mandatory or Cleared');
  }
  if (estPopulation != null && !(Number.isInteger(estPopulation) && estPopulation >= 0)) {
    throw new HttpError(400, 'estPopulation must be a whole number of 0 or more');
  }
}

/** Timeline entry when a zone goes Mandatory */
function logMandatory(conn, req, emergencyId, zoneName) {
  return q.addStatusUpdate(conn, {
    emergencyId,
    newStatus: 'Mandatory evacuation',
    notes: `Mandatory evacuation ordered for ${zoneName}`,
    // Dispatcher_ID references Dispatcher, so an Admin's change is logged as "system"
    dispatcherId: req.user.role === 'Dispatcher' ? req.user.userId : null,
  });
}

export async function addZone(req, res) {
  const emergencyId = Number(req.params.id);
  const { name, status, estPopulation } = req.body;
  if (!name) throw new HttpError(400, 'name is required');
  checkZoneBody(req.body);
  if (!(await q.getEmergency(emergencyId))) throw new HttpError(404, 'Emergency not found');

  const zoneNo = await withTransaction(async (conn) => {
    const no = await q.addZone(conn, { emergencyId, name, status, estPopulation });
    if (status === 'Mandatory') await logMandatory(conn, req, emergencyId, name);
    return no;
  });
  res.status(201).json({ Emergency_ID: emergencyId, Zone_No: zoneNo });
}

export async function updateZone(req, res) {
  const emergencyId = Number(req.params.id);
  const zoneNo = Number(req.params.zoneNo);
  const { name, status, estPopulation } = req.body;
  checkZoneBody(req.body);

  await withTransaction(async (conn) => {
    const zone = await q.getZoneForUpdate(conn, emergencyId, zoneNo);
    if (!zone) throw new HttpError(404, 'Zone not found');
    await q.updateZone(conn, emergencyId, zoneNo, { name, status, estPopulation });
    if (status === 'Mandatory' && zone.Status !== 'Mandatory') {
      await logMandatory(conn, req, emergencyId, name || zone.Name);
    }
  });
  res.json({ Emergency_ID: emergencyId, Zone_No: zoneNo });
}
