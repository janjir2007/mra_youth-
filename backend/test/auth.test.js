const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

before(h.setup);
after(h.teardown);

const hidden = (obj) => {
  const json = JSON.stringify(obj);
  return !json.includes('pinHash') && !json.includes('tokenVersion') && !json.includes('passwordHash');
};

test('signup creates a pending member; client cannot set status, tier or memberNo', async () => {
  const phone = h.nextPhone();
  const res = await h.api('POST', '/api/app/auth/signup', {
    body: {
      name: 'Д. Наран', phone, role: 'Замын инженер', city: 'Дархан', pin: '654321',
      status: 'approved', tier: 'gold', memberNo: 99, tokenVersion: 5,
    },
  });
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.member.status, 'pending');
  assert.equal(res.body.member.tier, 'basic');
  assert.equal(res.body.member.memberNo, null);
  assert.equal(res.body.member.company, '');
  assert.ok(hidden(res.body));

  const me = await h.api('GET', '/api/app/me', { token: res.body.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.phone, phone);
  assert.ok(hidden(me.body));
});

test('signup validation', async () => {
  const ok = { name: 'Д. Наран', phone: h.nextPhone(), role: 'Замчин', city: 'УБ', pin: '123456' };
  const cases = [
    [{ ...ok, name: 'Ab' }, /3/],
    [{ ...ok, phone: '1234567' }, /8 оронтой/],
    [{ ...ok, phone: '1234567a' }, /8 оронтой/],
    [{ ...ok, pin: '12345' }, /6 цифр/],
    [{ ...ok, pin: 'abcdef' }, /6 цифр/],
    [{ ...ok, role: '' }, /Мэргэжил/],
    [{ ...ok, city: undefined }, /Хот/],
  ];
  for (const [body, msg] of cases) {
    const res = await h.api('POST', '/api/app/auth/signup', { body });
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.match(res.body.message, msg);
  }
  const first = await h.api('POST', '/api/app/auth/signup', { body: ok });
  assert.equal(first.status, 201);
  const dup = await h.api('POST', '/api/app/auth/signup', { body: { ...ok, name: 'Өөр хүн' } });
  assert.equal(dup.status, 409);
  assert.match(dup.body.message, /бүртгэгдсэн/);
});

test('login with phone + PIN; pending and rejected members can log in', async () => {
  const m = await h.member();
  const good = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } });
  assert.equal(good.status, 200);
  assert.equal(good.body.member.status, 'pending');
  assert.ok(hidden(good.body));

  const wrong = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: '000000' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.message, 'Утас эсвэл PIN буруу байна.');
  const unknown = await h.api('POST', '/api/app/auth/login', { body: { phone: '11111111', pin: '000000' } });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.body.message, wrong.body.message);

  await h.api('POST', `/api/admin/members/${m.id}/reject`, { token: await h.admin() });
  const rejected = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.body.member.status, 'rejected');
});

test('login limit: 10 failures per IP + phone in 15 minutes', async () => {
  const m = await h.member();
  const ip = h.nextIp();
  for (let i = 0; i < 10; i += 1) {
    const r = await h.api('POST', '/api/app/auth/login', { ip, body: { phone: m.phone, pin: '000000' } });
    assert.equal(r.status, 401);
  }
  const blocked = await h.api('POST', '/api/app/auth/login', { ip, body: { phone: m.phone, pin: m.pin } });
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /хэт олон/);
  // Өөр IP-ээс ижил дугаар нээлттэй хэвээр
  const other = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } });
  assert.equal(other.status, 200);
  // Ижил IP-ээс өөр дугаар нээлттэй
  const m2 = await h.member();
  const sameIp = await h.api('POST', '/api/app/auth/login', { ip, body: { phone: m2.phone, pin: m2.pin } });
  assert.equal(sameIp.status, 200);
});

test('login limit: 30 failures per phone across all IPs in an hour', async () => {
  const m = await h.member();
  // 3 IP × 10 = 30 бүтэлгүй оролдлого (IP тус бүрийн хязгаарт хүрэхгүй)
  for (let i = 0; i < 3; i += 1) {
    const ip = h.nextIp();
    for (let j = 0; j < 10; j += 1) {
      const r = await h.api('POST', '/api/app/auth/login', { ip, body: { phone: m.phone, pin: '000000' } });
      assert.equal(r.status, 401);
    }
  }
  const blocked = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } });
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /1 цагийн/);
  // Өөр дугаарт нөлөөлөхгүй
  const m2 = await h.member();
  const other = await h.api('POST', '/api/app/auth/login', { body: { phone: m2.phone, pin: m2.pin } });
  assert.equal(other.status, 200);
});

test('successful logins do not count toward the limit', async () => {
  const m = await h.member();
  const ip = h.nextIp();
  for (let i = 0; i < 15; i += 1) {
    const r = await h.api('POST', '/api/app/auth/login', { ip, body: { phone: m.phone, pin: m.pin } });
    assert.equal(r.status, 200);
  }
});

const signupBody = () => ({ name: 'Хязгаар Тест', phone: h.nextPhone(), role: 'Оюутан', city: 'УБ', pin: '123456' });
const signupFrom = (ip, body) => h.api('POST', '/api/app/auth/signup', { ip, body });

test('signup limit: 100 successful signups per IP per hour', async () => {
  const ip = h.nextIp();
  // Нэг IP-ээс (жишээ нь нэг Wi-Fi) олон хүн: амжилтгүй оролдлого амжилттайн тоонд орохгүй
  for (let i = 0; i < 5; i += 1) assert.equal((await signupFrom(ip, { ...signupBody(), pin: '1' })).status, 400);
  for (let i = 0; i < 100; i += 1) {
    const r = await signupFrom(ip, signupBody());
    assert.equal(r.status, 201, `signup ${i + 1}`);
  }
  const blocked = await signupFrom(ip, signupBody());
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /хэт олон бүртгэл/);
  assert.equal((await signupFrom(h.nextIp(), signupBody())).status, 201);
});

test('signup limit: 100 failed attempts per IP per hour, counted separately', async () => {
  const ip = h.nextIp();
  for (let i = 0; i < 3; i += 1) assert.equal((await signupFrom(ip, signupBody())).status, 201);
  for (let i = 0; i < 100; i += 1) {
    const r = await signupFrom(ip, { ...signupBody(), phone: '123' });
    assert.equal(r.status, 400, `attempt ${i + 1}`);
  }
  const blocked = await signupFrom(ip, signupBody());
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /амжилтгүй оролдлого/);
  assert.equal((await signupFrom(h.nextIp(), { ...signupBody(), phone: '123' })).status, 400);
});

test('wrong token types are refused', async () => {
  const m = await h.member({ approve: true });
  const adminToken = await h.admin();
  const asAdmin = await h.api('GET', '/api/admin/dashboard', { token: m.token });
  assert.equal(asAdmin.status, 401);
  assert.equal(asAdmin.body.message, 'Админ эрхээр нэвтэрнэ үү.');
  const asMember = await h.api('GET', '/api/app/me', { token: adminToken });
  assert.equal(asMember.status, 401);
  assert.equal(asMember.body.message, 'Гишүүний эрхээр нэвтэрнэ үү.');
  const garbage = await h.api('GET', '/api/app/me', { token: 'not.a.token' });
  assert.equal(garbage.status, 401);
  const none = await h.api('GET', '/api/admin/members');
  assert.equal(none.status, 401);
  // Админ token-той ижил id-тай гишүүн байсан ч нэвтрэхгүй
  const meWithAdmin = await h.api('GET', '/api/app/registrations', { token: adminToken });
  assert.equal(meWithAdmin.status, 401);
});

test('member tokens last 90 days, admin tokens 7 days, from every route that issues one', async () => {
  const jwt = require('jsonwebtoken');
  const days = (token) => {
    const { iat, exp } = jwt.decode(token);
    return (exp - iat) / 86400;
  };
  const m = await h.member();
  const login = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } });
  const pin = await h.api('PUT', '/api/app/me/pin', { token: login.body.token, body: { currentPin: m.pin, newPin: '343434' } });
  for (const token of [m.token, login.body.token, pin.body.token]) assert.equal(days(token), 90);

  const adminToken = await h.admin();
  assert.equal(days(adminToken), 7);
  const username = `ttl${Date.now() % 100000}`;
  await h.api('POST', '/api/admin/admins', { token: adminToken, body: { name: 'TTL', username, password: 'ttl-pass-1', role: 'staff' } });
  const staff = await h.api('POST', '/api/admin/login', { body: { username, password: 'ttl-pass-1' } });
  const changed = await h.api('PUT', '/api/admin/me/password', { token: staff.body.token, body: { currentPassword: 'ttl-pass-1', newPassword: 'ttl-pass-2' } });
  assert.equal(days(staff.body.token), 7);
  assert.equal(days(changed.body.token), 7);

  // The server checks the expiry: a member token from 89 days ago works, one past 90 days does not
  const secret = process.env.JWT_SECRET;
  const now = Math.floor(Date.now() / 1000);
  const v = (await h.db.Member.findByPk(m.id)).tokenVersion;
  const sign = (iat, ttl) => jwt.sign({ id: m.id, type: 'member', v, iat }, secret, { algorithm: 'HS256', expiresIn: ttl });
  assert.equal((await h.api('GET', '/api/app/me', { token: sign(now - 89 * 86400, '90d') })).status, 200);
  assert.equal((await h.api('GET', '/api/app/me', { token: sign(now - 91 * 86400, '90d') })).status, 401);
  // A long-lived token is still ended at once by a PIN reset
  const old = sign(now - 60 * 86400, '90d');
  await h.api('POST', `/api/admin/members/${m.id}/reset-pin`, { token: adminToken, body: { pin: '565656' } });
  assert.equal((await h.api('GET', '/api/app/me', { token: old })).status, 401);
});

test('admin PIN reset logs the member out everywhere', async () => {
  const m = await h.member({ approve: true });
  const second = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } });
  assert.equal((await h.api('GET', '/api/app/me', { token: m.token })).status, 200);

  const bad = await h.api('POST', `/api/admin/members/${m.id}/reset-pin`, { token: await h.admin(), body: { pin: '12' } });
  assert.equal(bad.status, 400);
  const reset = await h.api('POST', `/api/admin/members/${m.id}/reset-pin`, { token: await h.admin(), body: { pin: '777777' } });
  assert.equal(reset.status, 200);

  assert.equal((await h.api('GET', '/api/app/me', { token: m.token })).status, 401);
  assert.equal((await h.api('GET', '/api/app/me', { token: second.body.token })).status, 401);
  const oldPin = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } });
  assert.equal(oldPin.status, 401);
  const newPin = await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: '777777' } });
  assert.equal(newPin.status, 200);
  assert.equal((await h.api('GET', '/api/app/me', { token: newPin.body.token })).status, 200);
});

test('member changes own PIN: needs current PIN, other sessions end', async () => {
  const m = await h.member();
  const other = (await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } })).body.token;
  const wrong = await h.api('PUT', '/api/app/me/pin', { token: m.token, body: { currentPin: '000000', newPin: '222222' } });
  assert.equal(wrong.status, 400);
  const res = await h.api('PUT', '/api/app/me/pin', { token: m.token, body: { currentPin: m.pin, newPin: '222222' } });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
  assert.equal((await h.api('GET', '/api/app/me', { token: other })).status, 401);
  assert.equal((await h.api('GET', '/api/app/me', { token: m.token })).status, 401);
  assert.equal((await h.api('GET', '/api/app/me', { token: res.body.token })).status, 200);
  assert.equal((await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: '222222' } })).status, 200);
});

test('member edits profile but not status, tier, memberNo or phone', async () => {
  const m = await h.member();
  const res = await h.api('PUT', '/api/app/me', {
    token: m.token,
    body: { name: 'Шинэ Нэр', company: 'МЗЗХ', status: 'approved', tier: 'gold', memberNo: 5, phone: '12345678' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.name, 'Шинэ Нэр');
  assert.equal(res.body.company, 'МЗЗХ');
  assert.equal(res.body.status, 'pending');
  assert.equal(res.body.tier, 'basic');
  assert.equal(res.body.memberNo, null);
  assert.equal(res.body.phone, m.phone);
});

test('member deletes own account with PIN; registrations go too', async () => {
  const m = await h.member({ approve: true });
  const a = await h.activity();
  const reg = await h.api('POST', '/api/app/registrations', { token: m.token, body: { activityId: a.id } });
  assert.equal(reg.status, 201);

  const wrong = await h.api('DELETE', '/api/app/me', { token: m.token, body: { pin: '000000' } });
  assert.equal(wrong.status, 400);
  const res = await h.api('DELETE', '/api/app/me', { token: m.token, body: { pin: m.pin } });
  assert.equal(res.status, 200);
  assert.equal(await h.db.Member.count({ where: { id: m.id } }), 0);
  assert.equal(await h.db.Registration.count({ where: { memberId: m.id } }), 0);
  assert.equal((await h.api('GET', '/api/app/me', { token: m.token })).status, 401);
  assert.equal((await h.api('POST', '/api/app/auth/login', { body: { phone: m.phone, pin: m.pin } })).status, 401);
});

test('admin login, /auth/me and errors are Mongolian JSON', async () => {
  const token = await h.admin();
  const me = await h.api('GET', '/api/admin/auth/me', { token });
  assert.equal(me.status, 200);
  assert.ok(hidden(me.body));
  const bad = await h.api('POST', '/api/admin/login', { body: { username: 'testadmin', password: 'wrong-pass' } });
  assert.equal(bad.status, 401);
  assert.match(bad.body.message, /нууц үг буруу/);
  const nf = await h.api('GET', '/api/nope');
  assert.equal(nf.status, 404);
  assert.equal(typeof nf.body.message, 'string');
});
