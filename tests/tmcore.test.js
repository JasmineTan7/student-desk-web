// Unit tests for tmcore.js (class timing by date). Run: node --test tests/
// Node's built-in runner, no npm packages. Dates are fixed so the tests do not depend on today.
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../tmcore.js');

const cur = { days: 'Mon,Thu', t: { Mon: '16:00', Thu: '20:00' }, h: 1.5, dh: {}, sf: { Mon: 's:Physics', Thu: 's:Chemistry' } };
const row = (day, start, hours, f) => ({ day, on: true, start, hours, f: f || '' });
const allRows = on => T.DOW7.map(d => on.find(r => r.day === d) || { day: d, on: false, start: '', hours: 1, f: '' });

test('no change scheduled: every date uses the student row', () => {
  assert.equal(T.at(cur, [], null, '2027-01-04').t.Mon, '16:00');
  assert.equal(T.at(cur, [], null, '2027-01-04').src, 'current');
});

test('immediate change (effective today): old timing kept for yesterday and before, new from today', () => {
  const today = '2027-01-04', nt = T.build(allRows([row('Tue', '17:00', 2, 's:Physics'), row('Thu', '20:00', 1.5)]));
  const pend = Object.assign({ from: today }, nt);
  assert.equal(T.due(pend, today), true);
  const r = T.apply(cur, [], pend);
  assert.deepEqual(r.hist, [{ to: '2027-01-03', t: cur.t, h: 1.5, d: 'Mon,Thu', sf: cur.sf }]);
  assert.deepEqual(T.at(r.cur, r.hist, null, '2027-01-03').days, ['Mon', 'Thu']);   // past days keep their own class days
  assert.equal(T.at(r.cur, r.hist, null, '2027-01-03').t.Mon, '16:00');
  assert.deepEqual(T.at(r.cur, r.hist, null, today).days, ['Tue', 'Thu']);
  assert.equal(T.at(r.cur, r.hist, null, today).t.Tue, '17:00');
  assert.equal(T.hoursOn(T.at(r.cur, r.hist, null, today), 'Tue'), 2);
});

test('future-dated change: old timing before effectiveFrom, new timing on and after it', () => {
  const pend = Object.assign({ from: '2027-01-12' }, T.build(allRows([row('Mon', '17:30', 1.5)])));
  assert.equal(T.due(pend, '2027-01-04'), false);                     // not applied yet
  assert.equal(T.at(cur, [], pend, '2027-01-11').t.Mon, '16:00');      // day before: previous timing
  assert.equal(T.at(cur, [], pend, '2027-01-11').src, 'current');
  assert.equal(T.at(cur, [], pend, '2027-01-12').t.Mon, '17:30');      // effective date: new timing
  assert.equal(T.at(cur, [], pend, '2027-01-12').src, 'pending');
  assert.deepEqual(T.at(cur, [], pend, '2027-02-01').days, ['Mon']);
  // the day comes: same answers once it is applied, and the old timing is kept as history
  const r = T.apply(cur, [], pend);
  assert.equal(T.at(r.cur, r.hist, null, '2027-01-11').t.Mon, '16:00');
  assert.equal(T.at(r.cur, r.hist, null, '2027-01-11').src, 'hist');
  assert.equal(T.at(r.cur, r.hist, null, '2027-01-12').t.Mon, '17:30');
});

test('overriding a pending change: only the latest scheduled change counts', () => {
  const first = Object.assign({ from: '2027-01-12' }, T.build(allRows([row('Mon', '17:30', 1.5)])));
  const second = Object.assign({ from: '2027-01-26' }, T.build(allRows([row('Wed', '15:00', 1)])));
  assert.equal(T.at(cur, [], first, '2027-01-12').t.Mon, '17:30');
  // replaced (one change per student): 12/01 is back to the old timing, the new one starts 26/01
  assert.equal(T.at(cur, [], second, '2027-01-12').t.Mon, '16:00');
  assert.deepEqual(T.at(cur, [], second, '2027-01-25').days, ['Mon', 'Thu']);
  assert.deepEqual(T.at(cur, [], second, '2027-01-26').days, ['Wed']);
  // and the replacement is checked against the timing in force without the old change
  const err = T.validate({ from: '2027-01-26', rows: allRows([row('Mon', '16:00', 1.5), row('Thu', '20:00', 1.5)]) }, { today: '2027-01-04', inForce: T.at(cur, [], null, '2027-01-26') });
  assert.match(err[0].m, /already in force/);
});

test('history is preserved: earlier periods still answer for their dates', () => {
  const hist = [{ to: '2026-06-30', t: { Fri: '10:00' }, h: 1, d: 'Fri' }];
  const pend = Object.assign({ from: '2027-01-12' }, T.build(allRows([row('Mon', '17:30', 1.5)])));
  const r = T.apply(cur, hist, pend);
  assert.equal(r.hist.length, 2);
  assert.deepEqual(T.at(r.cur, r.hist, null, '2026-06-01').days, ['Fri']);
  assert.equal(T.at(r.cur, r.hist, null, '2026-12-01').t.Thu, '20:00');
  assert.equal(T.at(r.cur, r.hist, null, '2027-01-12').t.Mon, '17:30');
});

test('apply twice (reload before the save reached the sheet) adds no second history entry', () => {
  const pend = Object.assign({ from: '2027-01-12' }, T.build(allRows([row('Mon', '17:30', 1.5)])));
  const a = T.apply(cur, [], pend), b = T.apply(a.cur, a.hist, pend);
  assert.deepEqual(b.hist, a.hist);
  assert.deepEqual(b.cur, a.cur);
});

test('effectiveFrom validation: missing, malformed, impossible date, in the past', () => {
  const rows = allRows([row('Mon', '17:00', 1.5)]), ctx = { today: '2027-01-04', inForce: cur };
  assert.match(T.validate({ from: '', rows }, ctx)[0].m, /Enter the date the new timing starts/);
  assert.match(T.validate({ from: 'invalid', rows }, ctx)[0].m, /DD\/MM\/YY/);
  assert.match(T.validate({ from: '2027-02-30', rows }, ctx)[0].m, /DD\/MM\/YY/);
  assert.match(T.validate({ from: '2027-01-03', rows }, ctx)[0].m, /today or a later date/);
  assert.deepEqual(T.validate({ from: '2027-01-04', rows }, ctx), []);   // today is allowed (immediate change)
  assert.equal(T.isISO('2027-02-28'), true);
});

test('timing validation: days, 24-hour times, hours, midnight, no change', () => {
  const ctx = { today: '2027-01-04', inForce: cur };
  assert.match(T.validate({ from: '2027-01-11', rows: allRows([]) }, ctx)[0].m, /Tick at least one class day/);
  assert.equal(T.validate({ from: '2027-01-11', rows: allRows([row('Mon', '4pm', 1)]) }, ctx)[0].f, 'start:Mon');
  assert.equal(T.validate({ from: '2027-01-11', rows: allRows([row('Mon', '16:00', 0)]) }, ctx)[0].f, 'hours:Mon');
  assert.equal(T.validate({ from: '2027-01-11', rows: allRows([row('Mon', '16:00', 13)]) }, ctx)[0].f, 'hours:Mon');
  assert.match(T.validate({ from: '2027-01-11', rows: allRows([row('Mon', '23:00', 2)]) }, ctx)[0].m, /end by midnight/);
  assert.match(T.validate({ from: '2027-01-11', rows: allRows([row('Mon', '16:00', 1.5), row('Thu', '20:00', 1.5)]) }, ctx)[0].m, /already in force/);
});

test('double booking: an overlap with another class is refused, touching end/start is fine', () => {
  const ctx = o => ({ today: '2027-01-04', inForce: cur, others: o });
  const rows = allRows([row('Sat', '10:00', 1)]);
  const e = T.validate({ from: '2027-01-11', rows }, ctx([{ name: 'Test Beta', day: 'Sat', start: '10:30', end: 12 * 60 }]));
  assert.equal(e.length, 1); assert.equal(e[0].f, 'start:Sat'); assert.match(e[0].m, /overlaps Test Beta \(10:30–12:00\)/);
  assert.deepEqual(T.validate({ from: '2027-01-11', rows }, ctx([{ name: 'Test Beta', day: 'Sat', start: '11:00', end: 12 * 60 }])), []);
  assert.deepEqual(T.validate({ from: '2027-01-11', rows }, ctx([{ name: 'Test Beta', day: 'Sun', start: '10:00', end: 11 * 60 }])), []);
});

test('build: the most common hours become the default, others per day', () => {
  const nt = T.build(allRows([row('Mon', '16:00', 2), row('Wed', '16:00', 2), row('Fri', '09:00', 1)]));
  assert.deepEqual(nt.days, ['Mon', 'Wed', 'Fri']);
  assert.equal(nt.h, 2); assert.deepEqual(nt.dh, { Fri: 1 });
});
