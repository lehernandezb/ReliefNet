import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/responders.queries.js';

export async function list(_req, res) {
  res.json(await q.listResponders());
}

export async function create(req, res) {
  const { firstName, lastName, agencyId } = req.body;
  if (!firstName || !lastName) throw new HttpError(400, 'firstName and lastName are required');
  if (!agencyId) throw new HttpError(400, 'agencyId is required');
  const id = await withTransaction((conn) => q.createResponder(conn, req.body));
  res.status(201).json({ Person_ID: id });
}
