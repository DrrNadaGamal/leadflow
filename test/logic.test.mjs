import assert from 'node:assert/strict';
import { applyOp, seed, view, taskState, addDays } from '../api/_logic.js';
const T = '2026-11-25';
const s = seed(T);
// overdue / today / upcoming come from the date
assert.equal(taskState({ done: false, due: '2026-11-24' }, T), 'overdue');
assert.equal(taskState({ done: false, due: T }, T), 'today');
assert.equal(taskState({ done: false, due: '2026-11-26' }, T), 'upcoming');
assert.equal(taskState({ done: true, due: '2026-11-01' }, T), 'done');
// stats
let v = view(s, T);
assert.ok(v.stats.openCount > 0 && v.stats.openValue > 0);
assert.ok(v.stats.forecast < v.stats.openValue);
assert.equal(v.stats.winRate, Math.round((3 / 5) * 100));
assert.ok(v.stats.overdue >= 2);
// create + validation
applyOp(s, { type: 'lead.save', lead: { name: 'Test Lead', email: 'a@b.co', value: 1000, source: 'cold' } }, T);
assert.throws(() => applyOp(s, { type: 'lead.save', lead: { name: '' } }, T), /name required/);
assert.throws(() => applyOp(s, { type: 'lead.save', lead: { name: 'X', email: 'bad' } }, T), /invalid email/);
const lead = s.leads.find((l) => l.name === 'Test Lead');
assert.equal(lead.stage, 'new');
// move to won closes the lead and completes open tasks
applyOp(s, { type: 'task.add', leadId: lead.id, text: 'Call', due: T }, T);
applyOp(s, { type: 'lead.move', id: lead.id, stage: 'won' }, T);
assert.equal(s.leads.find((l) => l.id === lead.id).closed, T);
assert.ok(s.tasks.filter((t) => t.leadId === lead.id).every((t) => t.done));
assert.throws(() => applyOp(s, { type: 'lead.move', id: lead.id, stage: 'nope' }, T), /bad stage/);
// reopen clears closed
applyOp(s, { type: 'lead.move', id: lead.id, stage: 'qualified' }, T);
assert.equal(s.leads.find((l) => l.id === lead.id).closed, null);
// snooze moves an overdue task from today, not from the past
const od = s.tasks.find((t) => t.due < T && !t.done);
applyOp(s, { type: 'task.snooze', id: od.id, days: 2 }, T);
assert.equal(s.tasks.find((t) => t.id === od.id).due, addDays(T, 2));
// delete cascades
applyOp(s, { type: 'lead.delete', id: lead.id }, T);
assert.ok(!s.notes.some((n) => n.leadId === lead.id) && !s.tasks.some((t) => t.leadId === lead.id));
// notes
assert.throws(() => applyOp(s, { type: 'note.add', leadId: 'l_1', text: '  ' }, T), /empty/);
applyOp(s, { type: 'note.add', leadId: 'l_1', text: 'hello <b>x</b>' }, T);
assert.equal(s.notes[0].text, 'hello <b>x</b>'); // stored as text; the UI escapes on render
console.log('logic tests passed');
