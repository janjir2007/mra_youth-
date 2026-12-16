// Тест бүр үргэлж mra_youth_test сан дээр ажиллана. .env-ийн DB_NAME-ийг дарж бичнэ.
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const TEST_DB = 'mra_youth_test';
process.env.DB_NAME = TEST_DB;
process.env.NODE_ENV = 'test';
// X-Forwarded-For-оор IP солих: хязгаарлалтыг тест бүрт тусад нь шалгана
process.env.TRUST_PROXY = '1';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'road-youth-test-uploads');
process.env.JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

const createDatabase = require('../src/createDb');
const db = require('../src/models');
const migrate = require('../src/migrate');
const app = require('../src/app');
const { today, addDays } = require('../src/services/dates');

if (db.sequelize.config.database !== TEST_DB) {
  throw new Error(`Тест зөвхөн ${TEST_DB} дээр ажиллана (одоо: ${db.sequelize.config.database}).`);
}

let server;
let base;
let ipSeq = 0;
let phoneSeq = 0;

// Тест бүр шинэ IP-ээс (хүсвэл ip-г өөрөө өгнө)
const nextIp = () => `10.${(ipSeq >> 16) & 255}.${(ipSeq >> 8) & 255}.${(ipSeq++ & 255) + 1}`;
const nextPhone = () => String(80000000 + process.pid % 1000 * 1000 + (phoneSeq++));

async function setup() {
  await createDatabase(TEST_DB);
  await migrate({ force: true });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
}

async function teardown() {
  await new Promise((resolve) => server.close(resolve));
  await db.sequelize.close();
}

async function api(method, url, { token, body, ip = nextIp() } = {}) {
  const headers = { 'X-Forwarded-For': ip };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, body: data, headers: res.headers };
}

// Promise-ийг хадгална: зэрэг дуудсан ч тест админ нэг л удаа үүснэ
let adminToken;
function admin() {
  adminToken ??= (async () => {
    const a = db.Admin.build({ username: 'testadmin', name: 'Тест админ', role: 'superadmin' });
    await a.setPassword('test-password-1');
    await a.save();
    const res = await api('POST', '/api/admin/login', { body: { username: 'testadmin', password: 'test-password-1' } });
    return res.body.token;
  })();
  return adminToken;
}

// API-аар бүртгүүлнэ. approve = true бол админ батална.
async function member({ approve = false, pin = '123456', ...fields } = {}) {
  const body = { name: 'Тест Гишүүн', phone: nextPhone(), role: 'Инженер', city: 'Улаанбаатар', pin, ...fields };
  const res = await api('POST', '/api/app/auth/signup', { body });
  if (res.status !== 201) throw new Error(`signup ${res.status} ${JSON.stringify(res.body)}`);
  let m = res.body.member;
  if (approve) {
    const r = await api('POST', `/api/admin/members/${m.id}/approve`, { token: await admin() });
    if (r.status !== 200) throw new Error(`approve ${r.status} ${JSON.stringify(r.body)}`);
    m = r.body;
  }
  return { ...m, token: res.body.token, pin: body.pin };
}

async function activity(fields = {}) {
  const res = await api('POST', '/api/admin/activities', {
    token: await admin(),
    body: { kind: 'workshop', title: 'Тест workshop', date: addDays(today(), 7), capacity: 10, ...fields },
  });
  if (res.status !== 201) throw new Error(`activity ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

// Шалгалт оруулахгүйгээр DB-д шууд (жишээ нь өнгөрсөн огноотой)
const rawActivity = (fields) => db.Activity.create({
  kind: 'event', title: 'Шууд', date: addDays(today(), 7), capacity: 10, ...fields,
});

module.exports = {
  setup, teardown, api, admin, member, activity, rawActivity, nextIp, nextPhone, db, today, addDays, base: () => base,
};
