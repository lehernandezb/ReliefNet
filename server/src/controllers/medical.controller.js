import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/medical.queries.js';

const FIELDS = ['medicalCondition', 'allergy', 'medication', 'mobilityNeeds'];

export async function list(req, res) {
  res.json(await q.listMedical(Number(req.params.personId)));
}

export async function create(req, res) {
  if (!FIELDS.some((field) => req.body[field])) {
    throw new HttpError(400, 'Fill in at least one of: condition, allergy, medication, mobility needs');
  }
  const infoNumber = await withTransaction(async (conn) => {
    const n = await q.addMedical(conn, Number(req.params.personId), req.body);
    if (n === null) throw new HttpError(404, 'Person not found');
    return n;
  });
  res.status(201).json({ Info_Number: infoNumber });
}

export async function remove(req, res) {
  const ok = await q.deleteMedical(Number(req.params.personId), Number(req.params.infoNumber));
  if (!ok) throw new HttpError(404, 'Medical record not found');
  res.json({ ok: true });
}
