import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOverdue, label, localToday } from '../src/types/operations.ts';
test('overdue tasks respect date boundaries, completion and absent deadlines', () => {
  assert.equal(isOverdue({ status: 'TODO', due_date: '2026-10-02' }, '2026-10-03'), true);
  assert.equal(isOverdue({ status: 'BLOCKED', due_date: '2026-10-02' }, '2026-10-03'), true);
  assert.equal(isOverdue({ status: 'TODO', due_date: '2026-10-03' }, '2026-10-03'), false);
  assert.equal(isOverdue({ status: 'DONE', due_date: '2026-10-02' }, '2026-10-03'), false);
  assert.equal(isOverdue({ status: 'IN_PROGRESS', due_date: null }, '2026-10-03'), false);
  assert.equal(label('NOT_STARTED'), 'Not started');
  assert.match(localToday(), /^\d{4}-\d{2}-\d{2}$/);
});
