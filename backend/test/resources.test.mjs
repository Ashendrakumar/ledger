import assert from 'node:assert/strict';
import { test } from 'node:test';
import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/ledger-test';
process.env.JWT_ACCESS_SECRET = 'unit-test-access-secret-long-enough-32';
process.env.OTP_PEPPER = 'unit-test-otp-pepper-long-enough-32!!';

const { registerResourceRoutes } = await import('../dist/resources.js');
const { EntryModel, UserModel } = await import('../dist/models.js');

test('record GET can return tombstones only when explicitly requested', async (t) => {
  const originalUserFindOne = UserModel.findOne;
  const originalEntryFindOne = EntryModel.findOne;
  const ownerId = new Types.ObjectId();
  const deletedAt = new Date('2026-12-01T10:00:00.000Z');
  const deletedEntry = {
    _id: new Types.ObjectId(),
    ownerId,
    clientId: 'deleted-entry',
    kind: 'actual',
    type: 'expense',
    amountPaise: 1000,
    category: 'Food',
    month: '2026-12',
    date: '2026-12-01',
    deletedAt,
  };
  const token = jwt.sign({ sub: ownerId.toString() }, process.env.JWT_ACCESS_SECRET);
  const app = Fastify({ logger: false });

  t.after(async () => {
    UserModel.findOne = originalUserFindOne;
    EntryModel.findOne = originalEntryFindOne;
    await app.close();
  });

  UserModel.findOne = () => ({
    select() { return this; },
    async lean() { return { _id: ownerId }; },
  });
  EntryModel.findOne = (filter) => ({
    lean: () => ({
      exec: async () => Object.hasOwn(filter, 'deletedAt') ? null : deletedEntry,
    }),
  });
  registerResourceRoutes(app);

  const headers = { authorization: `Bearer ${token}` };
  const ordinaryRead = await app.inject({ method: 'GET', url: '/api/v1/entries/deleted-entry', headers });
  assert.equal(ordinaryRead.statusCode, 404);

  const conflictRead = await app.inject({
    method: 'GET',
    url: '/api/v1/entries/deleted-entry?includeDeleted=true',
    headers,
  });
  assert.equal(conflictRead.statusCode, 200);
  assert.equal(conflictRead.json().data.deletedAt, deletedAt.toISOString());
});
