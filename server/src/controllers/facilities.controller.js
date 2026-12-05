import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/facilities.queries.js';

export async function list(_req, res) {
  res.json(await q.listFacilities());
}

/** Body: { delta: number } — e.g. +3 when people check in, -1 when someone leaves */
export async function adjustOccupancy(req, res) {
  const delta = Number(req.body.delta);
  if (!Number.isInteger(delta)) throw new HttpError(400, 'delta must be a whole number');
  const facilityId = Number(req.params.id);
  if (!Number.isInteger(facilityId) || facilityId <= 0) throw new HttpError(400, 'id must be a positive integer');
  await withTransaction(async (conn) => {
    const r = await q.adjustOccupancy(conn, facilityId, delta);
    if (r === null) throw new HttpError(404, 'Facility not found');
    if (r.error) throw new HttpError(409, r.error);
  });
  res.json({ ok: true });
}

/** Optional whole number >= 0; undefined / null / '' means "not given" */
function checkWhole(value, field) {
  if (value === undefined || value === null || value === '') return;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new HttpError(400, `${field} must be a whole number of 0 or more`);
}

export async function create(req, res) {
  const { name, kind, emergencyId, zoneNo } = req.body;
  if (!name) throw new HttpError(400, 'name is required');
  if (!['Shelter', 'Hospital'].includes(kind)) {
    throw new HttpError(400, "kind must be 'Shelter' or 'Hospital'");
  }
  const max = Number(req.body.maxCapacity);
  if (req.body.maxCapacity == null || req.body.maxCapacity === '' || !Number.isInteger(max) || max < 0) {
    throw new HttpError(400, 'maxCapacity is required and must be a non-negative integer');
  }
  checkWhole(req.body.currentOccupancy, 'currentOccupancy');
  checkWhole(req.body.staffNumber, 'staffNumber');
  if (kind === 'Hospital') {
    checkWhole(req.body.hospital?.erWaitTime, 'erWaitTime');
    checkWhole(req.body.hospital?.bedsAvailable, 'bedsAvailable');
  }
  // Same rule as the CHECK constraint, but with a message that says what's wrong
  if (Number(req.body.currentOccupancy || 0) > max) {
    throw new HttpError(400, `currentOccupancy (${req.body.currentOccupancy}) can't be more than maxCapacity (${max})`);
  }

  const hasE = emergencyId != null && emergencyId !== '';
  const hasZ = zoneNo != null && zoneNo !== '';
  if (hasE !== hasZ) {
    throw new HttpError(400, 'emergencyId and zoneNo must be provided together');
  }
  if (hasE && !(await q.zoneExists(Number(emergencyId), Number(zoneNo)))) {
    throw new HttpError(400, `Zone ${zoneNo} doesn't exist for emergency ${emergencyId}`);
  }

  const id = await withTransaction((conn) => q.createFacility(conn, req.body));
  res.status(201).json({ Facility_ID: id });
}

export async function updateHospital(req, res) {
  const facilityId = Number(req.params.id);
  if (!Number.isInteger(facilityId) || facilityId <= 0) throw new HttpError(400, 'id must be a positive integer');
  // ER_Wait_Time has no CHECK in the schema, so this is the only thing stopping a negative wait.
  // null is allowed and clears the value.
  checkWhole(req.body.erWaitTime, 'erWaitTime');
  checkWhole(req.body.bedsAvailable, 'bedsAvailable');

  const updated = await q.updateHospital(facilityId, req.body);
  if (updated === null) throw new HttpError(400, 'Send erWaitTime and/or bedsAvailable');
  if (!updated) throw new HttpError(404, 'Hospital not found');
  res.json({ ok: true });
}
