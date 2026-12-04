import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/victims.queries.js';

const STATUSES = ['Missing', 'Located', 'Evacuated'];

/**
 * Shared checks for the victim fields.
 * - 'Admitted' is only set by admitting to a facility (#8), so it can't be set by hand.
 * - A zone only makes sense together with its emergency. MySQL skips a composite FK check
 *   when any part is NULL, so a zone with no emergency would slip through without this.
 */
function checkVictimFields({ evacStatus, emergencyId, zoneNo }) {
  if (evacStatus !== undefined && !STATUSES.includes(evacStatus)) {
    throw new HttpError(400, `evacStatus must be one of: ${STATUSES.join(', ')} (use admit for Admitted)`);
  }
  if (zoneNo && !emergencyId) {
    throw new HttpError(400, 'zoneNo needs an emergencyId (a zone belongs to an emergency)');
  }
}

export async function list(req, res) {
  res.json(await q.listVictims({ emergencyId: req.query.emergencyId ? Number(req.query.emergencyId) : undefined }));
}

export async function create(req, res) {
  const { firstName, lastName } = req.body;
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  checkVictimFields(req.body);
  const id = await withTransaction((conn) => q.createVictim(conn, req.body));
  res.status(201).json({ Person_ID: id });
}

export async function createFromPerson(req, res) {
  checkVictimFields(req.body);
  await q.makeExistingPersonVictim(Number(req.params.personId), req.body);
  res.status(201).json({ Person_ID: Number(req.params.personId) });
}

export async function update(req, res) {
  const body = { ...req.body };
  // Changing the emergency clears the old zone unless a new one is sent with it
  if (body.emergencyId !== undefined && body.zoneNo === undefined) body.zoneNo = null;
  if (body.zoneNo && body.emergencyId === undefined) {
    throw new HttpError(400, 'Send emergencyId together with zoneNo');
  }
  checkVictimFields(body);
  const ok = await q.updateVictim(Number(req.params.personId), body);
  if (!ok) throw new HttpError(404, 'Victim not found');
  res.json({ ok: true });
}

/** Throwing inside withTransaction makes it ROLLBACK, so a 409 leaves every row as it was */
function failIfError(result) {
  if (result === null) throw new HttpError(404, 'Victim not found');
  if (result.error) throw new HttpError(result.status || 409, result.error);
}

export async function admit(req, res) {
  const facilityId = Number(req.body.facilityId);
  if (!facilityId) throw new HttpError(400, 'facilityId is required');
  const result = await withTransaction(async (conn) => {
    const r = await q.admitVictim(conn, Number(req.params.personId), facilityId);
    failIfError(r);
    return r;
  });
  res.json(result);
}

export async function discharge(req, res) {
  const result = await withTransaction(async (conn) => {
    const r = await q.dischargeVictim(conn, Number(req.params.personId));
    failIfError(r);
    return r;
  });
  res.json(result);
}
