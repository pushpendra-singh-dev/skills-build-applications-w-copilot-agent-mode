import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function recordFrom(input: unknown): Record<string, unknown> {
  return typeof input === 'object' && input !== null ? input as Record<string, unknown> : {};
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  const input = recordFrom(_input);
  const userId = typeof input.userId === 'string' ? input.userId : '';
  const teamId = typeof input.teamId === 'string' ? input.teamId : '';
  const type = typeof input.type === 'string' ? input.type.trim() : '';
  const minutes = typeof input.minutes === 'number' ? input.minutes : Number.NaN;

  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(teamId)) {
    throw httpError(400, 'A valid userId and teamId are required');
  }
  if (!type || !Number.isFinite(minutes) || minutes <= 0) {
    throw httpError(400, 'Activity type and positive minutes are required');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) {
    throw httpError(404, 'User or team not found');
  }
  const userIdInTeam = user._id.toString();
  const teamIdForUser = user.team?.toString();
  const teamListsUser = team.members.some((member) => member.toString() === userIdInTeam);
  if (teamIdForUser !== team._id.toString() || !teamListsUser) {
    throw httpError(400, 'User does not belong to team');
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  const input = recordFrom(_input);
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const mascot = typeof input.mascot === 'string' ? input.mascot.trim() : '';
  const members = Array.isArray(input.members) ? input.members : [];

  if (!name) {
    throw httpError(400, 'Team name is required');
  }
  if (!mascot) {
    throw httpError(400, 'Team mascot is required');
  }
  if (members.some((member) => typeof member !== 'string' || !mongoose.isValidObjectId(member))) {
    throw httpError(400, 'Team members must be valid user IDs');
  }

  const memberIds = members as string[];
  const existingMemberCount = await User.countDocuments({ _id: { $in: memberIds } });
  if (existingMemberCount !== memberIds.length) {
    throw httpError(404, 'One or more team members were not found');
  }

  const team = await Team.create({ name, mascot, members: memberIds });
  if (memberIds.length > 0) {
    await Team.updateMany(
      { _id: { $ne: team._id }, members: { $in: memberIds } },
      { $pull: { members: { $in: memberIds } } },
    );
    await User.updateMany(
      { _id: { $in: memberIds } },
      { $set: { team: team._id } },
    );
  }
  return team;
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teamIds = totals.map((entry) => entry._id);
  const teams = await Team.find({ _id: { $in: teamIds } }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return totals
    .map((entry) => ({
      teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  const user = await User.findOne({ email: _userEmail }).lean();
  if (!user) {
    throw httpError(404, 'User not found');
  }

  const recent = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const recentType = typeof recent?.type === 'string' ? recent.type : '';
  const goal = typeof user.fitnessGoal === 'string' ? user.fitnessGoal : '';

  const focus = goal || recentType;
  let workout = await Workout.findOne({ focus }).lean();
  if (!workout && recentType) {
    workout = await Workout.findOne({ focus: recentType }).lean();
  }
  if (!workout) {
    workout = await Workout.findOne({}).lean();
  }
  if (!workout) {
    return [];
  }

  const reason = goal
    ? `Matches your ${goal} goal${recentType ? ` based on recent ${recentType} activity` : ''}.`
    : `Based on your recent ${recentType || 'fitness'} activity.`;

  return [{ ...workout, reason }];
}

export { User };
