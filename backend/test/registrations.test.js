const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

before(h.setup);
after(h.teardown);

const register = (m, body) => h.api('POST', '/api/app/registrations', { token: m.token, body });
const adminReg = async (action, id, body) => h.api('POST', `/api/admin/registrations/${id}/${action}`, { token: await h.admin(), body });

const players = (n, prefix = 'Тоглогч') => Array.from({ length: n }, (_, i) => ({ name: `${prefix} ${i + 1}`, gameId: `${1000 + i}` }));

test('only approved members can register', async () => {
  const a = await h.activity();
  const pending = await h.member();
  const r1 = await register(pending, { activityId: a.id });
  assert.equal(r1.status, 403);
  assert.match(r1.body.message, /батлагдсаны дараа/);

  const rejected = await h.member();
  await h.api('POST', `/api/admin/members/${rejected.id}/reject`, { token: await h.admin() });
  const r2 = await register(rejected, { activityId: a.id });
  assert.equal(r2.status, 403);
  assert.match(r2.body.message, /татгалзсан/);

  const guest = await h.api('POST', '/api/app/registrations', { body: { activityId: a.id } });
  assert.equal(guest.status, 401);
});

test('one active registration per member; may apply again after rejection', async () => {
  const a = await h.activity();
  const m = await h.member({ approve: true });
  const first = await register(m, { activityId: a.id });
  assert.equal(first.status, 201);
  assert.equal(first.body.status, 'pending');
  const dup = await register(m, { activityId: a.id });
  assert.equal(dup.status, 409);

  await adminReg('approve', first.body.id);
  assert.equal((await register(m, { activityId: a.id })).status, 409);

  const rej = await adminReg('reject', first.body.id, { adminNote: 'Шаардлага хангаагүй' });
  assert.equal(rej.status, 200);
  assert.equal(rej.body.adminNote, 'Шаардлага хангаагүй');
  const again = await register(m, { activityId: a.id });
  assert.equal(again.status, 201);

  // Татгалзсан хуучин бүртгэлийг дахин батлахад давхардлыг шалгана
  const reApprove = await adminReg('approve', first.body.id);
  assert.equal(reApprove.status, 409);
  assert.match(reApprove.body.message, /аль хэдийн бүртгүүлсэн/);
});

test('two people racing for the last seat: exactly one gets it', async () => {
  for (let round = 0; round < 3; round += 1) {
    const a = await h.activity({ capacity: 2 });
    const first = await h.member({ approve: true });
    assert.equal((await register(first, { activityId: a.id })).status, 201);
    const [m1, m2] = await Promise.all([h.member({ approve: true }), h.member({ approve: true })]);
    const results = await Promise.all([register(m1, { activityId: a.id }), register(m2, { activityId: a.id })]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.match(results.find((r) => r.status === 409).body.message, /Суудал/);
    const detail = await h.api('GET', `/api/app/activities/${a.id}`);
    assert.equal(detail.body.usedSeats, 2);
    assert.equal(detail.body.freeSeats, 0);
  }
});

test('the same member registering twice at once creates one registration', async () => {
  const a = await h.activity({ capacity: 50 });
  const m = await h.member({ approve: true });
  const results = await Promise.all(Array.from({ length: 5 }, () => register(m, { activityId: a.id })));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
  assert.equal(await h.db.Registration.count({ where: { activityId: a.id, memberId: m.id } }), 1);
});

test('pending and approved hold seats; rejected frees them; re-approve rechecks seats', async () => {
  const a = await h.activity({ capacity: 2 });
  const [m1, m2, m3] = await Promise.all([1, 2, 3].map(() => h.member({ approve: true })));
  const r1 = await register(m1, { activityId: a.id });
  const r2 = await register(m2, { activityId: a.id });
  await adminReg('approve', r2.body.id);
  assert.equal((await register(m3, { activityId: a.id })).status, 409);

  await adminReg('reject', r1.body.id);
  const r3 = await register(m3, { activityId: a.id });
  assert.equal(r3.status, 201);
  const full = await adminReg('approve', r1.body.id);
  assert.equal(full.status, 409);
  assert.match(full.body.message, /Суудал/);

  const list = await h.api('GET', '/api/admin/activities?kind=workshop', { token: await h.admin() });
  const row = list.body.items.find((x) => x.id === a.id);
  assert.equal(row.usedSeats, 2);
  assert.equal(row.freeSeats, 0);
});

test('deadline day is open, the day after is closed (Asia/Ulaanbaatar)', async () => {
  const m = await h.member({ approve: true });
  const today = h.today();
  const onDeadline = await h.rawActivity({ date: h.addDays(today, 5), deadline: today });
  const afterDeadline = await h.rawActivity({ date: h.addDays(today, 5), deadline: h.addDays(today, -1) });
  const eventToday = await h.rawActivity({ date: today });
  const eventYesterday = await h.rawActivity({ date: h.addDays(today, -1) });

  assert.equal((await register(m, { activityId: onDeadline.id })).status, 201);
  const closed = await register(m, { activityId: afterDeadline.id });
  assert.equal(closed.status, 409);
  assert.match(closed.body.message, /хаагдсан/);
  assert.equal((await register(m, { activityId: eventToday.id })).status, 201);
  assert.equal((await register(m, { activityId: eventYesterday.id })).status, 409);

  const open = await h.api('GET', `/api/app/activities/${onDeadline.id}`);
  assert.equal(open.body.registrationOpen, true);
  const shut = await h.api('GET', `/api/app/activities/${afterDeadline.id}`);
  assert.equal(shut.body.registrationOpen, false);
});

test('unpublished activities cannot be seen or registered', async () => {
  const m = await h.member({ approve: true });
  const a = await h.activity({ published: false });
  assert.equal((await h.api('GET', `/api/app/activities/${a.id}`)).status, 404);
  assert.equal((await register(m, { activityId: a.id })).status, 404);
  const list = await h.api('GET', '/api/app/activities?limit=100');
  assert.ok(!list.body.items.some((x) => x.id === a.id));
});

test('team rules', async () => {
  const a = await h.activity({ kind: 'event', category: 'E-sport', title: 'ML Cup', capacity: 10, teamSize: 5 });
  assert.equal(a.teamSize, 5);
  const [c1, c2, c3] = await Promise.all([1, 2, 3].map(() => h.member({ approve: true })));

  const noName = await register(c1, { activityId: a.id, players: players(5) });
  assert.equal(noName.status, 400);
  assert.match(noName.body.message, /Багийн нэр/);
  const four = await register(c1, { activityId: a.id, teamName: 'Замчид', players: players(4) });
  assert.equal(four.status, 400);
  assert.match(four.body.message, /яг 5/);
  const six = await register(c1, { activityId: a.id, teamName: 'Замчид', players: players(6) });
  assert.equal(six.status, 400);
  const blankPlayer = await register(c1, { activityId: a.id, teamName: 'Замчид', players: [...players(4), { name: ' ' }] });
  assert.equal(blankPlayer.status, 400);

  const ok = await register(c1, { activityId: a.id, teamName: 'Замчид', players: players(5) });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.players.length, 5);
  assert.deepEqual(Object.keys(ok.body.players[0]).sort(), ['gameId', 'name']);

  const sameName = await register(c2, { activityId: a.id, teamName: '  ЗАМЧИД ', players: players(5) });
  assert.equal(sameName.status, 409);
  assert.match(sameName.body.message, /нэртэй баг/);

  // Баг 5 суудал: 10 суудалд 2 баг
  assert.equal((await register(c2, { activityId: a.id, teamName: 'Гүүрчид', players: players(5) })).status, 201);
  const third = await register(c3, { activityId: a.id, teamName: 'Гуравдугаар', players: players(5) });
  assert.equal(third.status, 409);
  assert.match(third.body.message, /Суудал/);

  const detail = await h.api('GET', `/api/app/activities/${a.id}`);
  assert.equal(detail.body.usedSeats, 10);

  // Татгалзсан багийн нэрийг дахин ашиглаж болно
  await adminReg('reject', ok.body.id);
  const reuse = await register(c3, { activityId: a.id, teamName: 'замчид', players: players(5) });
  assert.equal(reuse.status, 201);
  // Нэр давхцсан татгалзсан багийг дахин батлахгүй
  const reApprove = await adminReg('approve', ok.body.id);
  assert.equal(reApprove.status, 409);

  // Ганцаарчилсан арга хэмжээ багийн талбар хүлээн авахгүй
  const solo = await h.activity();
  const refused = await register(c1, { activityId: solo.id, teamName: 'Баг', players: players(2) });
  assert.equal(refused.status, 400);
  assert.match(refused.body.message, /ганцаарчлан/);

  // Бүртгэлтэй үед багийн хэмжээг өөрчлөхгүй
  const change = await h.api('PUT', `/api/admin/activities/${a.id}`, { token: await h.admin(), body: { teamSize: 3 } });
  assert.equal(change.status, 409);

  // CSV-д баг, тоглогчид орно
  const csv = await h.api('GET', `/api/admin/registrations/export?activityId=${a.id}`, { token: await h.admin() });
  assert.equal(csv.status, 200);
  assert.match(csv.body, /Гүүрчид/);
  assert.match(csv.body, /Тоглогч 1 \(1000\)/);
});

test('member cancels own registration until the activity date has passed', async () => {
  const m = await h.member({ approve: true });
  const other = await h.member({ approve: true });
  const a = await h.activity();
  const reg = await register(m, { activityId: a.id });
  assert.equal((await h.api('DELETE', `/api/app/registrations/${reg.body.id}`, { token: other.token })).status, 404);
  assert.equal((await h.api('DELETE', `/api/app/registrations/${reg.body.id}`, { token: m.token })).status, 200);
  assert.equal(await h.db.Registration.count({ where: { id: reg.body.id } }), 0);

  const todayEvent = await h.rawActivity({ date: h.today() });
  const r2 = await register(m, { activityId: todayEvent.id });
  assert.equal((await h.api('DELETE', `/api/app/registrations/${r2.body.id}`, { token: m.token })).status, 200);

  const past = await h.rawActivity({ date: h.addDays(h.today(), -1) });
  const old = await h.db.Registration.create({ memberId: m.id, activityId: past.id, status: 'approved' });
  const late = await h.api('DELETE', `/api/app/registrations/${old.id}`, { token: m.token });
  assert.equal(late.status, 409);
  assert.match(late.body.message, /өнгөрсөн/);
});

test('activity with registrations cannot be deleted', async () => {
  const token = await h.admin();
  const m = await h.member({ approve: true });
  const a = await h.activity();
  await register(m, { activityId: a.id });
  const del = await h.api('DELETE', `/api/admin/activities/${a.id}`, { token });
  assert.equal(del.status, 409);
  assert.match(del.body.message, /нууна/);
  const hide = await h.api('PUT', `/api/admin/activities/${a.id}/published`, { token, body: { published: false } });
  assert.equal(hide.status, 200);
  assert.equal(hide.body.published, false);

  const empty = await h.activity();
  assert.equal((await h.api('DELETE', `/api/admin/activities/${empty.id}`, { token })).status, 200);
});

test('activity validation and capacity changes', async () => {
  const token = await h.admin();
  const base = { kind: 'course', title: 'Сургалт', date: h.addDays(h.today(), 3), capacity: 5 };
  assert.equal((await h.api('POST', '/api/admin/activities', { token, body: { ...base, capacity: 0 } })).status, 400);
  assert.equal((await h.api('POST', '/api/admin/activities', { token, body: { ...base, kind: 'party' } })).status, 400);
  assert.equal((await h.api('POST', '/api/admin/activities', { token, body: { ...base, date: '2026-02-30' } })).status, 400);
  assert.equal((await h.api('POST', '/api/admin/activities', { token, body: { ...base, deadline: h.addDays(h.today(), 9) } })).status, 400);
  assert.equal((await h.api('POST', '/api/admin/activities', { token, body: { ...base, teamSize: 1 } })).status, 400);
  const c = await h.api('POST', '/api/admin/activities', { token, body: { ...base, days: 2, topics: 'Нэг\nХоёр\n\n' } });
  assert.equal(c.status, 201);
  assert.deepEqual(c.body.topics, ['Нэг', 'Хоёр']);
  assert.equal(c.body.freeSeats, 5);

  const [m1, m2] = await Promise.all([h.member({ approve: true }), h.member({ approve: true })]);
  await register(m1, { activityId: c.body.id });
  await register(m2, { activityId: c.body.id });
  const shrink = await h.api('PUT', `/api/admin/activities/${c.body.id}`, { token, body: { capacity: 1 } });
  assert.equal(shrink.status, 409);
  const ok = await h.api('PUT', `/api/admin/activities/${c.body.id}`, { token, body: { capacity: 2, deadline: null } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.freeSeats, 0);
});

test('public activity list and detail with own registration', async () => {
  const m = await h.member({ approve: true });
  const a = await h.activity({ kind: 'meeting', category: 'Карьер' });
  await register(m, { activityId: a.id });
  const list = await h.api('GET', '/api/app/activities?kind=meeting&category=Карьер');
  assert.equal(list.status, 200);
  for (const key of ['items', 'total', 'page', 'limit', 'pages']) assert.ok(key in list.body);
  assert.ok(list.body.items.every((x) => x.kind === 'meeting' && x.category === 'Карьер'));
  assert.ok(list.body.items.some((x) => x.id === a.id && x.freeSeats === 9));

  const guest = await h.api('GET', `/api/app/activities/${a.id}`);
  assert.ok(!('myRegistration' in guest.body));
  const mine = await h.api('GET', `/api/app/activities/${a.id}`, { token: m.token });
  assert.equal(mine.body.myRegistration.memberId, m.id);
  assert.equal(mine.body.myRegistration.status, 'pending');

  const past = await h.api('GET', '/api/app/activities?when=past&limit=100');
  assert.ok(past.body.items.every((x) => x.date < h.today()));

  const myRegs = await h.api('GET', '/api/app/registrations', { token: m.token });
  assert.equal(myRegs.body.items[0].activity.title, a.title);

  const adminList = await h.api('GET', `/api/admin/registrations?kind=meeting&status=pending&q=${encodeURIComponent(a.title)}`, { token: await h.admin() });
  assert.equal(adminList.status, 200);
  assert.ok(adminList.body.items.some((x) => x.activityId === a.id && x.member.id === m.id));
});

test('activity image upload checks file bytes; preset banners are kept', async () => {
  const token = await h.admin();
  const a = await h.activity({ image: 'mlbb' });
  assert.equal(a.image, 'mlbb');
  const upload = async (bytes, name) => {
    const form = new FormData();
    form.append('image', new Blob([bytes]), name);
    const res = await fetch(`${h.base()}/api/admin/activities/${a.id}/image`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form,
    });
    return { status: res.status, body: await res.json() };
  };
  const fake = await upload(Buffer.from('<svg></svg>'), 'x.png');
  assert.equal(fake.status, 400);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
  const ok = await upload(png, 'a.png');
  assert.equal(ok.status, 200);
  assert.match(ok.body.image, /^\/uploads\/[0-9a-f-]+\.png$/);
  const served = await fetch(h.base() + ok.body.image);
  assert.equal(served.status, 200);
  const del = await h.api('DELETE', `/api/admin/activities/${a.id}/image`, { token });
  assert.equal(del.body.image, '');
  assert.equal((await fetch(h.base() + ok.body.image)).status, 404);
});
