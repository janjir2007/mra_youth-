const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

before(h.setup);
after(h.teardown);

const approve = async (id) => h.api('POST', `/api/admin/members/${id}/approve`, { token: await h.admin() });

test('first approval gives the next number starting at 1', async () => {
  const a = await h.member();
  const b = await h.member();
  const ra = await approve(a.id);
  assert.equal(ra.status, 200);
  assert.equal(ra.body.memberNo, 1);
  assert.equal(ra.body.status, 'approved');
  assert.equal((await approve(b.id)).body.memberNo, 2);
  const again = await approve(a.id);
  assert.equal(again.status, 409);
});

test('concurrent approvals of different members never share a number', async () => {
  const members = await Promise.all(Array.from({ length: 8 }, () => h.member()));
  const results = await Promise.all(members.map((m) => approve(m.id)));
  for (const r of results) assert.equal(r.status, 200);
  const numbers = results.map((r) => r.body.memberNo).sort((x, y) => x - y);
  assert.equal(new Set(numbers).size, numbers.length);
  // Өмнөх тестээс 1, 2 олгогдсон
  assert.deepEqual(numbers, [3, 4, 5, 6, 7, 8, 9, 10]);
});

test('approving the same member twice at once gives one number', async () => {
  const m = await h.member();
  const [r1, r2] = await Promise.all([approve(m.id), approve(m.id)]);
  assert.deepEqual([r1.status, r2.status].sort(), [200, 409]);
  const row = await h.db.Member.findByPk(m.id);
  assert.equal(row.memberNo, 11);
  const counter = await h.db.Counter.findByPk('memberNo');
  assert.equal(counter.value, 11);
});

test('numbers are never reused; reject then approve keeps the old number', async () => {
  const m = await h.member();
  const no = (await approve(m.id)).body.memberNo;
  assert.equal(no, 12);

  const rej = await h.api('POST', `/api/admin/members/${m.id}/reject`, { token: await h.admin() });
  assert.equal(rej.status, 200);
  assert.equal(rej.body.status, 'rejected');
  assert.equal(rej.body.memberNo, 12);
  const back = await approve(m.id);
  assert.equal(back.body.memberNo, 12);

  // Хамгийн сүүлийн дугаартай гишүүнийг устгаад ч дараагийнх нь 13
  const del = await h.api('DELETE', `/api/admin/members/${m.id}`, { token: await h.admin() });
  assert.equal(del.status, 200);
  const next = await h.member();
  assert.equal((await approve(next.id)).body.memberNo, 13);
});

test('a member who was rejected first gets a number on first approval', async () => {
  const m = await h.member();
  await h.api('POST', `/api/admin/members/${m.id}/reject`, { token: await h.admin() });
  const r = await approve(m.id);
  assert.equal(r.body.memberNo, 14);
});

test('tier and admin edit', async () => {
  const m = await h.member({ approve: true });
  const token = await h.admin();
  const bad = await h.api('PUT', `/api/admin/members/${m.id}/tier`, { token, body: { tier: 'platinum' } });
  assert.equal(bad.status, 400);
  const t = await h.api('PUT', `/api/admin/members/${m.id}/tier`, { token, body: { tier: 'plus' } });
  assert.equal(t.body.tier, 'plus');
  const e = await h.api('PUT', `/api/admin/members/${m.id}`, { token, body: { city: 'Эрдэнэт', status: 'pending', memberNo: 1 } });
  assert.equal(e.status, 200);
  assert.equal(e.body.city, 'Эрдэнэт');
  assert.equal(e.body.status, 'approved');
  assert.notEqual(e.body.memberNo, 1);
  const other = await h.member();
  const dupPhone = await h.api('PUT', `/api/admin/members/${m.id}`, { token, body: { phone: other.phone } });
  assert.equal(dupPhone.status, 409);
});

test('app member list: approved only, never the phone', async () => {
  const gold = await h.member({ approve: true, name: 'Алтан Гишүүн', company: 'Алтай Инфра ХХК' });
  await h.api('PUT', `/api/admin/members/${gold.id}/tier`, { token: await h.admin(), body: { tier: 'gold' } });
  const pending = await h.member({ name: 'Хүлээгдэж Буй' });

  const denied = await h.api('GET', '/api/app/members', { token: pending.token });
  assert.equal(denied.status, 403);
  const guest = await h.api('GET', '/api/app/members');
  assert.equal(guest.status, 401);

  const res = await h.api('GET', '/api/app/members?limit=100', { token: gold.token });
  assert.equal(res.status, 200);
  for (const key of ['items', 'total', 'page', 'limit', 'pages']) assert.ok(key in res.body);
  const raw = JSON.stringify(res.body);
  const phones = (await h.db.Member.findAll()).map((x) => x.phone);
  for (const p of phones) assert.ok(!raw.includes(p), `phone ${p} leaked`);
  assert.ok(!raw.includes('Хүлээгдэж Буй'));
  for (const item of res.body.items) {
    assert.deepEqual(Object.keys(item).sort(), ['company', 'id', 'memberNo', 'name', 'role', 'tier']);
  }
  const golds = await h.api('GET', '/api/app/members?tier=gold', { token: gold.token });
  assert.ok(golds.body.items.every((x) => x.tier === 'gold'));
  assert.ok(golds.body.items.some((x) => x.name === 'Алтан Гишүүн'));
});

test('admin member list filters, CSV export and dashboard', async () => {
  const token = await h.admin();
  const list = await h.api('GET', '/api/admin/members?status=pending', { token });
  assert.equal(list.status, 200);
  assert.ok(list.body.items.length > 0);
  assert.ok(list.body.items.every((x) => x.status === 'pending'));
  assert.ok(!JSON.stringify(list.body).includes('pinHash'));
  const byNo = await h.api('GET', '/api/admin/members?q=1', { token });
  assert.ok(byNo.body.items.some((x) => x.memberNo === 1));
  assert.equal((await h.api('GET', '/api/admin/members?status=bogus', { token })).status, 400);

  const csv = await h.api('GET', '/api/admin/members/export', { token });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.match(csv.body, /Гишүүний №/);

  const dash = await h.api('GET', '/api/admin/dashboard', { token });
  assert.equal(dash.status, 200);
  assert.equal(dash.body.totalMembers, await h.db.Member.count());
  assert.equal(dash.body.pendingMembers, await h.db.Member.count({ where: { status: 'pending' } }));
  assert.ok(dash.body.newestPendingMembers.length <= 5);
  assert.ok(!JSON.stringify(dash.body).includes('pinHash'));
});

test('staff admins cannot manage admins', async () => {
  const token = await h.admin();
  const created = await h.api('POST', '/api/admin/admins', {
    token, body: { name: 'Ажилтан', username: 'staff1', password: 'staff-pass-1', role: 'staff' },
  });
  assert.equal(created.status, 201);
  const login = await h.api('POST', '/api/admin/login', { body: { username: 'staff1', password: 'staff-pass-1' } });
  const res = await h.api('GET', '/api/admin/admins', { token: login.body.token });
  assert.equal(res.status, 403);
  assert.equal((await h.api('GET', '/api/admin/members', { token: login.body.token })).status, 200);
});

test('CSV exports use the Ulaanbaatar date, not the UTC date', async () => {
  const token = await h.admin();
  const m = await h.member({ approve: true, name: 'Өглөөний Гишүүн' });
  const a = await h.activity({ title: 'Өглөөний арга хэмжээ' });
  const reg = await h.api('POST', '/api/app/registrations', { token: m.token, body: { activityId: a.id } });
  // 2026-12-16 23:30 UTC = 2026-12-17 07:30 УБ (08:00-аас өмнө: UTC огноо нэг өдөр хоцорно)
  const when = '2026-12-16T23:30:00Z';
  await h.db.sequelize.query('UPDATE members SET created_at = :when WHERE id = :id', { replacements: { when, id: m.id } });
  await h.db.sequelize.query('UPDATE registrations SET created_at = :when WHERE id = :id', { replacements: { when, id: reg.body.id } });

  const row = (csv, needle) => csv.split('\r\n').find((line) => line.includes(needle));
  const members = await h.api('GET', '/api/admin/members/export?q=Өглөөний', { token });
  assert.match(row(members.body, 'Өглөөний Гишүүн'), /"2026-12-17"/);
  assert.doesNotMatch(row(members.body, 'Өглөөний Гишүүн'), /2026-12-16/);
  const regs = await h.api('GET', `/api/admin/registrations/export?activityId=${a.id}`, { token });
  assert.match(row(regs.body, 'Өглөөний арга хэмжээ'), new RegExp(`^"${reg.body.id}","2026-12-17"`));
});
