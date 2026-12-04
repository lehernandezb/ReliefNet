import * as q from '../queries/teams.queries.js';

export async function list(_req, res) {
  res.json(await q.listTeams());
}

import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';

const SETTABLE_STATUSES = ['Available', 'Off Duty'];

export async function create(req, res) {
  const { teamName, agencyId, size } = req.body;
  if (!teamName || !agencyId) throw new HttpError(400, 'teamName and agencyId are required');
  if (size != null && !(Number.isInteger(size) && size >= 0)) {
    throw new HttpError(400, 'size must be a whole number of 0 or more');
  }
  const id = await q.createTeam(req.body);
  res.status(201).json({ Team_ID: id });
}

export async function update(req, res) {
  const teamId = Number(req.params.id);
  const { status } = req.body;
  if (status !== undefined && !SETTABLE_STATUSES.includes(status)) {
    throw new HttpError(400, 'status must be Available or Off Duty (Deployed is set by dispatch)');
  }

  await withTransaction(async (conn) => {
    const team = await q.getTeamForUpdate(conn, teamId);
    if (!team) throw new HttpError(404, 'Team not found');
    if (status !== undefined && status !== team.Status &&
        (team.Active_Assignments > 0 || team.Status === 'Deployed')) {
      throw new HttpError(409, 'Team has an active assignment. Complete or cancel it before changing its status.');
    }
    await q.updateTeam(conn, teamId, req.body);
  });
  res.json({ Team_ID: teamId });
}
