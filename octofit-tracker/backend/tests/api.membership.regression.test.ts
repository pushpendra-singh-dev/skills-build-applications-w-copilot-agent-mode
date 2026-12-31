import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Activity, Team, User, Workout } from '../src/models/index.js';

let mongo: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
beforeEach(async () => {
  await Promise.all([Activity.deleteMany({}), Team.deleteMany({}), User.deleteMany({}), Workout.deleteMany({})]);
});

describe('team membership regressions', () => {
  it('rejects activity creation when the user does not belong to the requested team', async () => {
    const assignedTeam = await Team.create({ name: 'Assigned', mascot: 'A', members: [] });
    const requestedTeam = await Team.create({ name: 'Requested', mascot: 'B', members: [] });
    const user = await User.create({
      name: 'Mona',
      email: 'mona@example.com',
      team: assignedTeam._id,
      fitnessGoal: 'endurance',
    });

    const response = await request(app).post('/api/activities').send({
      userId: user._id.toString(),
      teamId: requestedTeam._id.toString(),
      type: 'run',
      minutes: 30,
    });

    expect(response.status).toBe(400);
    expect(await Activity.countDocuments()).toBe(0);
  });

  it('moves selected members and synchronizes both sides of team membership', async () => {
    const previousTeam = await Team.create({ name: 'Previous', mascot: 'A', members: [] });
    const user = await User.create({
      name: 'Mona',
      email: 'mona@example.com',
      team: previousTeam._id,
      fitnessGoal: 'endurance',
    });
    await Team.updateOne({ _id: previousTeam._id }, { $addToSet: { members: user._id } });

    const response = await request(app).post('/api/teams').send({
      name: 'New team',
      mascot: 'B',
      members: [user._id.toString()],
    });

    expect(response.status).toBe(201);
    const newTeamId = response.body.team._id;
    const updatedUser = await User.findById(user._id).lean();
    const updatedPreviousTeam = await Team.findById(previousTeam._id).lean();
    const newTeam = await Team.findById(newTeamId).lean();
    expect(updatedUser?.team?.toString()).toBe(newTeamId);
    expect(updatedPreviousTeam?.members.map((member) => member.toString())).not.toContain(user._id.toString());
    expect(newTeam?.members.map((member) => member.toString())).toContain(user._id.toString());
  });
});
