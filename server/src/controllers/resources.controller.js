import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/resources.queries.js';

export async function list(req, res) {
  res.json(await q.listResources({ availableOnly: req.query.available === 'true' }));
}

/**
 * Body: { name, location, ownerId, kind: 'Vehicle' | 'Equipment',
 *         vehicle: { plateNumber, vehicleType, seats, fuelLevel },
 *         equipment: { equipmentType, quantity, isMedical } }
 */
/** Optional whole number in [min, max]; null/undefined/'' means "not given" */
function checkWhole(value, field, min, max = Infinity) {
  if (value === undefined || value === null || value === '') return;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    const range = max === Infinity ? `${min} or more` : `from ${min} to ${max}`;
    throw new HttpError(400, `${field} must be a whole number ${range}`);
  }
}

export async function create(req, res) {
  const { name, ownerId, kind, vehicle, equipment } = req.body;
  if (!name || !ownerId) throw new HttpError(400, 'name and ownerId are required');
  if (!['Vehicle', 'Equipment'].includes(kind)) throw new HttpError(400, "kind must be 'Vehicle' or 'Equipment'");

  // Same rules as the CHECK constraints on Vehicle / Equipment, but with a message that names the field
  if (kind === 'Vehicle') {
    checkWhole(vehicle?.seats, 'seats', 0);
    checkWhole(vehicle?.fuelLevel, 'fuelLevel', 0, 100);
  } else {
    checkWhole(equipment?.quantity, 'quantity', 0);
  }

  try {
    const id = await withTransaction((conn) => q.createResource(conn, req.body));
    res.status(201).json({ Resource_ID: id });
  } catch (err) {
    // Plate_Number is UNIQUE; the generic duplicate message wouldn't say which field clashed
    if (err.code === 'ER_DUP_ENTRY' && kind === 'Vehicle') {
      throw new HttpError(409, `A vehicle with plate number ${vehicle?.plateNumber} already exists`);
    }
    throw err;
  }
}

export async function owners(req, res) {
  res.json(await q.listResourceOwners());
}
