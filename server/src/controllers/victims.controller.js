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
async function checkVictimFields({ evacStatus, emergencyId, zoneNo }) {
  if (evacStatus !== undefined && !STATUSES.includes(evacStatus)) {
    throw new HttpError(400, `evacStatus must be one of: ${STATUSES.join(', ')} (use admit for Admitted)`);
  }
  if (zoneNo && !emergencyId) {
    throw new HttpError(400, 'zoneNo needs an emergencyId (a zone belongs to an emergency)');
  }
  // With no zone, MySQL skips the composite FK entirely, so an unknown emergency would be saved
  if (emergencyId && !(await q.emergencyExists(emergencyId))) {
    throw new HttpError(400, 'Emergency does not exist');
  }
}

function personIdFrom(req) {
  const id = Number(req.params.personId);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'personId must be a positive integer');
  return id;
}

export async function list(req, res) {
  res.json(await q.listVictims({ emergencyId: req.query.emergencyId ? Number(req.query.emergencyId) : undefined }));
}

export async function create(req, res) {
  const { firstName, lastName } = req.body;
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  await checkVictimFields(req.body);
  const id = await withTransaction((conn) => q.createVictim(conn, req.body));
  res.status(201).json({ Person_ID: id });
}

export async function createFromPerson(req, res) {
  const personId = personIdFrom(req);
  await checkVictimFields(req.body);
  if (await q.getVictimStatus(personId)) throw new HttpError(409, 'Person is already a victim');
  await q.makeExistingPersonVictim(personId, req.body);
  res.status(201).json({ Person_ID: personId });
}

export async function update(req, res) {
  const personId = personIdFrom(req);
  const body = { ...req.body };
  // Changing the emergency clears the old zone unless a new one is sent with it
  if (body.emergencyId !== undefined && body.zoneNo === undefined) body.zoneNo = null;
  if (body.zoneNo && body.emergencyId === undefined) {
    throw new HttpError(400, 'Send emergencyId together with zoneNo');
  }
  await checkVictimFields(body);

  const current = await q.getVictimStatus(personId);
  if (!current) throw new HttpError(404, 'Victim not found');
  // Admitted victims still hold a Facility_ID; leaving that state goes through discharge (#8)
  if (current === 'Admitted' && body.evacStatus !== undefined) {
    throw new HttpError(409, 'Victim is admitted to a facility; discharge them first');
  }

  await q.updateVictim(personId, body);
  res.json({ ok: true });
}

/** Throwing inside withTransaction makes it ROLLBACK, so a 409 leaves every row as it was */
function failIfError(result) {
  if (result === null) throw new HttpError(404, 'Victim not found');
  if (result.error) throw new HttpError(result.status || 409, result.error);
}

export async function admit(req, res) {
  const personId = personIdFrom(req);
  const facilityId = Number(req.body.facilityId);
  if (!facilityId) throw new HttpError(400, 'facilityId is required');
  const result = await withTransaction(async (conn) => {
    const r = await q.admitVictim(conn, personId, facilityId);
    failIfError(r);
    return r;
  });
  res.json(result);
}

export async function discharge(req, res) {
  const personId = personIdFrom(req);
  const result = await withTransaction(async (conn) => {
    const r = await q.dischargeVictim(conn, personId);
    failIfError(r);
    return r;
  });
  res.json(result);
}
