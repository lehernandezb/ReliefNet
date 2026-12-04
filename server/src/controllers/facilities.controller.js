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

// TODO: create (Facility + Shelter|Hospital)
