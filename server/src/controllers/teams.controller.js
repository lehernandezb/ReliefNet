import { withTransaction } from '../db.js';
import { HttpError } from '../middleware/errorHandler.js';
import * as q from '../queries/teams.queries.js';

export async function list(_req, res) {
  res.json(await q.listTeams());
}

const SETTABLE_STATUSES = ['Available', 'Off Duty'];

/** Shared checks for create and update (fields left out are skipped) */
function checkTeamBody({ teamName, size, latitude, longitude }) {
  if (teamName !== undefined && !String(teamName).trim()) {
    throw new HttpError(400, 'teamName cannot be blank');
  }
  if (size != null && !(Number.isInteger(size) && size >= 0)) {
    throw new HttpError(400, 'size must be a whole number of 0 or more');
  }
  if (latitude != null && !(typeof latitude === 'number' && latitude >= -90 && latitude <= 90)) {
    throw new HttpError(400, 'latitude must be a number between -90 and 90');
  }
  if (longitude != null && !(typeof longitude === 'number' && longitude >= -180 && longitude <= 180)) {
    throw new HttpError(400, 'longitude must be a number between -180 and 180');
  }
}

/** Team members (and leaders) must work for the agency that owns the team */
async function checkSameAgency(conn, team, personId) {
  const responder = await q.getResponder(conn, personId);
  if (!responder) throw new HttpError(404, 'Responder not found');
  if (responder.Agency_ID !== team.Agency_ID) {
    throw new HttpError(409, "That responder belongs to a different agency than this team");
  }
}

export async function create(req, res) {
  const { teamName, agencyId } = req.body;
  if (!teamName || !agencyId) throw new HttpError(400, 'teamName and agencyId are required');
  checkTeamBody(req.body);
  const id = await q.createTeam(req.body);
  res.status(201).json({ Team_ID: id });
}

export async function update(req, res) {
  const teamId = Number(req.params.id);
  const { status } = req.body;
  if (status !== undefined && !SETTABLE_STATUSES.includes(status)) {
    throw new HttpError(400, 'status must be Available or Off Duty (Deployed is set by dispatch)');
  }
  checkTeamBody(req.body);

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

export async function listMembers(req, res) {
  res.json(await q.listMembers(Number(req.params.id)));
}

export async function addMember(req, res) {
  const teamId = Number(req.params.id);
  const personId = Number(req.body.personId);
  if (!personId) throw new HttpError(400, 'personId is required');

  await withTransaction(async (conn) => {
    const team = await q.lockTeam(conn, teamId);
    if (!team) throw new HttpError(404, 'Team not found');
    await checkSameAgency(conn, team, personId);
    await q.addMember(conn, teamId, personId);
  });
  res.status(201).json({ ok: true });
}

export async function removeMember(req, res) {
  const teamId = Number(req.params.id);
  const personId = Number(req.params.personId);

  await withTransaction(async (conn) => {
    const team = await q.lockTeam(conn, teamId);
    if (!team) throw new HttpError(404, 'Team not found');
    if (team.Leader_ID === personId) throw new HttpError(409, 'Assign a new leader first');
    if (!(await q.removeMember(conn, teamId, personId))) {
      throw new HttpError(404, 'That responder is not on this team');
    }
  });
  res.json({ ok: true });
}

export async function setLeader(req, res) {
  const teamId = Number(req.params.id);
  const personId = Number(req.body.personId);
  if (!personId) throw new HttpError(400, 'personId is required');

  try {
    await withTransaction(async (conn) => {
      const team = await q.lockTeam(conn, teamId);
      if (!team) throw new HttpError(404, 'Team not found');
      await checkSameAgency(conn, team, personId);
      await q.setLeader(conn, teamId, personId);
    });
  } catch (err) {
    // Leader_ID is UNIQUE: this person already leads a different team
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'That responder already leads another team');
    throw err;
  }
  res.json({ ok: true });
}
