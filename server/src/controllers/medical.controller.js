import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/medical.queries.js';

const FIELDS = ['medicalCondition', 'allergy', 'medication', 'mobilityNeeds'];

function positiveInt(value, name) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${name} must be a positive integer`);
  return n;
}

export async function list(req, res) {
  res.json(await q.listMedical(positiveInt(req.params.personId, 'personId')));
}

export async function create(req, res) {
  const personId = positiveInt(req.params.personId, 'personId');

  // Trim so a field with only spaces counts as empty (stored as NULL)
  const record = Object.fromEntries(
    FIELDS.map((field) => [field, typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field]])
  );
  if (!FIELDS.some((field) => record[field])) {
    throw new HttpError(400, 'Fill in at least one of: condition, allergy, medication, mobility needs');
  }
  const infoNumber = await withTransaction(async (conn) => {
    const n = await q.addMedical(conn, personId, record);
    if (n === null) throw new HttpError(404, 'Person not found');
    return n;
  });
  res.status(201).json({ Info_Number: infoNumber });
}

export async function remove(req, res) {
  const ok = await q.deleteMedical(
    positiveInt(req.params.personId, 'personId'),
    positiveInt(req.params.infoNumber, 'infoNumber')
  );
  if (!ok) throw new HttpError(404, 'Medical record not found');
  res.json({ ok: true });
}
