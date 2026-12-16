// Серверийн цагийн бүс УБ биш байсан ч дүрэм УБ цагаар ажиллана
process.env.TZ = 'America/Los_Angeles';

const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { clock, ubNow, hasStarted } = require('../src/services/dates');

before(h.setup);
after(h.teardown);
afterEach(() => { clock.now = () => new Date(); });

// УБ = UTC+8. at('2026-12-16', '17:59') → тэр УБ цаг
const at = (date, time) => { clock.now = () => new Date(`${date}T${time}:00+08:00`); };
const D = '2026-12-16';
const NEXT = '2026-12-17';

const register = (m, id) => h.api('POST', '/api/app/registrations', { token: m.token, body: { activityId: id } });
const cancel = (m, id) => h.api('DELETE', `/api/app/registrations/${id}`, { token: m.token });
const detail = async (id) => (await h.api('GET', `/api/app/activities/${id}`)).body;

test('clock helpers use Ulaanbaatar time even when the process TZ differs', () => {
  assert.notEqual(new Date().getTimezoneOffset(), -480);
  assert.deepEqual(ubNow(new Date('2026-12-16T16:00:00Z')), { date: NEXT, time: '00:00' });
  assert.deepEqual(ubNow(new Date('2026-12-16T09:59:59Z')), { date: D, time: '17:59' });
  const now = new Date(`${D}T18:00:00+08:00`);
  assert.equal(hasStarted({ date: D, time: '18:00' }, now), true);
  assert.equal(hasStarted({ date: D, time: '18:01' }, now), false);
  assert.equal(hasStarted({ date: D, time: '' }, now), false);
  assert.equal(hasStarted({ date: '2026-12-15', time: '' }, now), true);
});

test('with a time: registration closes at the start time, not midnight', async () => {
  const a = await h.rawActivity({ date: D, time: '18:00' });
  const [m1, m2] = await Promise.all([h.member({ approve: true }), h.member({ approve: true })]);

  at(D, '17:59');
  assert.equal((await detail(a.id)).registrationOpen, true);
  assert.equal((await register(m1, a.id)).status, 201);

  at(D, '18:00');
  assert.equal((await detail(a.id)).registrationOpen, false);
  const late = await register(m2, a.id);
  assert.equal(late.status, 409);
  assert.match(late.body.message, /хаагдсан/);
});

test('with a time: members can cancel until the start time', async () => {
  const a = await h.rawActivity({ date: D, time: '09:30' });
  const [m1, m2] = await Promise.all([h.member({ approve: true }), h.member({ approve: true })]);
  at(D, '09:00');
  const r1 = (await register(m1, a.id)).body;
  const r2 = (await register(m2, a.id)).body;
  at(D, '09:29');
  assert.equal((await cancel(m1, r1.id)).status, 200);
  at(D, '09:30');
  const late = await cancel(m2, r2.id);
  assert.equal(late.status, 409);
  assert.match(late.body.message, /эхэлсэн/);
});

test('without a time: open and cancellable until the day ends', async () => {
  const a = await h.rawActivity({ date: D, time: '' });
  const [m1, m2] = await Promise.all([h.member({ approve: true }), h.member({ approve: true })]);
  at(D, '23:59');
  assert.equal((await detail(a.id)).registrationOpen, true);
  const r1 = (await register(m1, a.id)).body;
  assert.equal(r1.status, 'pending');
  at(NEXT, '00:00');
  assert.equal((await detail(a.id)).registrationOpen, false);
  assert.equal((await register(m2, a.id)).status, 409);
  assert.equal((await cancel(m1, r1.id)).status, 409);
});

test('deadline day is open until midnight, but never past the start time', async () => {
  const m = await h.member({ approve: true });
  // Маргааш 10:00-д эхэлнэ, бүртгэл өнөөдөр хаагдана: өнөөдөр 23:59 хүртэл нээлттэй
  const early = await h.rawActivity({ date: NEXT, time: '10:00', deadline: D });
  at(D, '23:59');
  assert.equal((await detail(early.id)).registrationOpen, true);
  at(NEXT, '00:00');
  assert.equal((await detail(early.id)).registrationOpen, false);
  assert.equal((await register(m, early.id)).status, 409);

  // Бүртгэл хаагдах өдөр = эхлэх өдөр: эхлэх цагт хаагдана
  const sameDay = await h.rawActivity({ date: D, time: '18:00', deadline: D });
  at(D, '17:59');
  assert.equal((await detail(sameDay.id)).registrationOpen, true);
  at(D, '18:00');
  assert.equal((await detail(sameDay.id)).registrationOpen, false);
  assert.equal((await register(m, sameDay.id)).status, 409);
});

test('an activity stays under "upcoming" until its day ends', async () => {
  const a = await h.rawActivity({ date: D, time: '18:00', published: true });
  const ids = async (when) => (await h.api('GET', `/api/app/activities?when=${when}&limit=100`)).body.items.map((x) => x.id);

  at(D, '23:59');
  assert.ok((await ids('upcoming')).includes(a.id));
  assert.ok(!(await ids('past')).includes(a.id));
  assert.equal((await detail(a.id)).registrationOpen, false);

  at(NEXT, '00:00');
  assert.ok(!(await ids('upcoming')).includes(a.id));
  assert.ok((await ids('past')).includes(a.id));
});
