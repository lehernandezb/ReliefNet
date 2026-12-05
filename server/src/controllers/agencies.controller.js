import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/agencies.queries.js';

export async function list(_req, res) {
  res.json(await q.listAgencies());
}

export async function create(req, res) {
  if (!req.body.name) throw new HttpError(400, 'name is required');
  const id = await withTransaction((conn) => q.createAgency(conn, req.body));
  res.status(201).json({ Agency_ID: id });
}

export async function update(req, res) {
  const { name } = req.body;
  if (name !== undefined && !String(name).trim()) {
    throw new HttpError(400, 'name cannot be empty');
  }
  const updated = await q.updateAgency(Number(req.params.id), req.body);
  if (updated === null) throw new HttpError(400, 'Nothing to update');
  if (!updated) throw new HttpError(404, 'Agency not found');
  res.json({ ok: true });
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export async function remove(req, res) {
  const id = Number(req.params.id);
  await withTransaction(async (conn) => {
    const info = await q.getAgencyDependents(conn, id);
    if (!info) throw new HttpError(404, 'Agency not found');
    if (info.Teams > 0) {
      throw new HttpError(409, `Agency still has ${plural(info.Teams, 'team')}. Reassign or delete them first.`);
    }
    if (info.Dispatchers > 0) {
      throw new HttpError(409, `Agency still has ${plural(info.Dispatchers, 'dispatcher')}. Move them to another agency first.`);
    }
    if (info.Resources > 0) {
      throw new HttpError(409, `Agency still has ${plural(info.Resources, 'resource')}. Reassign or delete them first.`);
    }
    try {
      await q.deleteAgency(conn, id, info.Owner_ID);
    } catch (err) {
      // Safety net for anything else that references the agency (e.g. dispatchers)
      if (err.errno === 1451) {
        throw new HttpError(409, 'Agency is still referenced by other records (e.g. dispatchers). Reassign or delete them first.');
      }
      throw err;
    }
  });
  res.json({ ok: true });
}
