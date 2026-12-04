import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/volunteers.queries.js';

export async function list(_req, res) {
  res.json(await q.listVolunteers());
}

export async function create(req, res) {
  const { firstName, lastName } = req.body;
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  const id = await withTransaction((conn) => q.createVolunteer(conn, req.body));
  res.status(201).json({ Person_ID: id });
}

export async function update(req, res) {
  const ok = await q.updateVolunteer(Number(req.params.personId), req.body);
  if (!ok) throw new HttpError(404, 'Volunteer not found');
  res.json({ ok: true });
}

export async function assign(req, res) {
  const { emergencyId } = req.body;
  if (!emergencyId) throw new HttpError(400, 'emergencyId is required');
  await q.assignToEmergency(Number(req.params.personId), Number(emergencyId));
  res.status(201).json({ ok: true });
}

export async function unassign(req, res) {
  const ok = await q.unassignFromEmergency(Number(req.params.personId), Number(req.params.emergencyId));
  if (!ok) throw new HttpError(404, 'That volunteer is not assigned to that emergency');
  res.json({ ok: true });
}
