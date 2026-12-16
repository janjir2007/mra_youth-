const { test } = require('node:test');
const assert = require('node:assert/strict');
const { today, addDays, isDate } = require('../src/services/dates');

test('today is computed in Asia/Ulaanbaatar (UTC+8), not server time', () => {
  // 2026-12-16 15:59 UTC = 23:59 УБ → 16-ны өдөр
  assert.equal(today(new Date('2026-12-16T15:59:59Z')), '2026-12-16');
  // 2026-12-16 16:00 UTC = 17-ны 00:00 УБ
  assert.equal(today(new Date('2026-12-16T16:00:00Z')), '2026-12-17');
  assert.equal(today(new Date('2026-12-31T20:00:00Z')), '2027-01-01');
});

test('date helpers', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.ok(isDate('2028-02-29'));
  assert.ok(!isDate('2026-02-29'));
  assert.ok(!isDate('2026-1-01'));
});
