const { Op } = require('sequelize');
const { bad, notFound } = require('./errors');
const { isDate } = require('./dates');

const MAX_INT = 2147483647;

const isInt = (value) => (typeof value === 'number' || /^-?\d{1,10}$/.test(String(value)))
  && Number.isInteger(Number(value)) && Math.abs(Number(value)) <= MAX_INT;

function checkText(value, rule) {
  const { label } = rule;
  if (typeof value !== 'string' || value.includes('\0')) throw bad(`«${label}» талбар текст байх ёстой.`);
  const text = rule.raw ? value : value.trim();
  if (rule.required && !text) throw bad(`«${label}» талбарыг бөглөнө үү.`);
  if (rule.min && text.length < rule.min) throw bad(`«${label}» хамгийн багадаа ${rule.min} тэмдэгт байна.`);
  const max = rule.max ?? (rule.long ? 20000 : 255);
  if (text.length > max) throw bad(`«${label}» хамгийн ихдээ ${max} тэмдэгт байна.`);
  return text;
}

function checkValue(value, rule) {
  const { label, type = 'string' } = rule;

  if (type === 'bool') {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    throw bad(`«${label}» талбар true эсвэл false байх ёстой.`);
  }

  if (type === 'int') {
    if (!isInt(value)) throw bad(`«${label}» талбар бүхэл тоо байх ёстой.`);
    const n = Number(value);
    if (rule.min !== undefined && n < rule.min) throw bad(`«${label}» хамгийн багадаа ${rule.min} байна.`);
    if (rule.max !== undefined && n > rule.max) throw bad(`«${label}» хамгийн ихдээ ${rule.max} байна.`);
    return n;
  }

  // Мөр бүр нэг зүйл: массив эсвэл мөр мөрөөр бичсэн текст (админы textarea)
  if (type === 'lines') {
    const list = typeof value === 'string' ? value.split(/\r?\n/) : value;
    if (!Array.isArray(list)) throw bad(`«${label}» жагсаалт байх ёстой.`);
    const items = list.map((x) => checkText(x, { label, max: 255 })).filter(Boolean);
    if (items.length > 50) throw bad(`«${label}» 50-аас олон мөр байж болохгүй.`);
    return items;
  }

  // Багийн тоглогчид: [{ name, gameId }]
  if (type === 'players') {
    if (!Array.isArray(value)) throw bad('Тоглогчдын жагсаалт буруу байна.');
    if (value.length > 100) throw bad('Тоглогчдын тоо хэт их байна.');
    return value.map((p, i) => {
      if (!p || typeof p !== 'object' || Array.isArray(p)) throw bad('Тоглогчийн мэдээлэл буруу байна.');
      return {
        name: checkText(p.name ?? '', { label: `${i + 1}-р тоглогчийн нэр`, required: true, max: 100 }),
        gameId: checkText(p.gameId ?? '', { label: `${i + 1}-р тоглогчийн ID`, max: 100 }),
      };
    });
  }

  const text = checkText(value, rule);
  if (rule.enum && !rule.enum.includes(text)) throw bad(`«${label}» буруу утгатай байна.`);
  if (text && type === 'date' && !isDate(text)) throw bad(`«${label}» YYYY-MM-DD хэлбэртэй байх ёстой.`);
  if (text && type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) throw bad(`«${label}» ЦЦ:ММ хэлбэртэй байх ёстой.`);
  if (type === 'phone' && !/^\d{8}$/.test(text)) throw bad('Утасны дугаар 8 оронтой байх ёстой.');
  if (type === 'pin' && !/^\d{6}$/.test(text)) throw bad(`«${label}» яг 6 цифр байна.`);
  if (text && type === 'username' && !/^[a-zA-Z0-9._-]{3,50}$/.test(text)) {
    throw bad('Нэвтрэх нэр 3–50 тэмдэгт, зөвхөн латин үсэг, тоо, цэг, зураас байна.');
  }
  // bcrypt 72 байтаас цааш тоохгүй
  if (type === 'password' && Buffer.byteLength(text) > 72) throw bad('Нууц үг хэт урт байна.');
  return text;
}

// Зөвхөн schema-д байгаа талбарыг буцаана (бусдыг, жишээ нь status, tier, memberNo-г үл тооно).
// partial = PUT үед ирээгүй талбарыг алгасна. nullable талбарт null эсвэл '' → null.
function validate(body, schema, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('Илгээсэн мэдээлэл буруу байна.');
  const out = {};
  for (const [key, rule] of Object.entries(schema)) {
    const value = body[key];
    if (rule.nullable && (value === null || value === '')) {
      if (rule.required && !partial) throw bad(`«${rule.label}» талбарыг бөглөнө үү.`);
      out[key] = null;
      continue;
    }
    if (value === undefined || (value === null && !partial)) {
      if (rule.required && !partial) throw bad(`«${rule.label}» талбарыг бөглөнө үү.`);
      continue;
    }
    if (value === null) throw bad(`«${rule.label}» талбар хоосон байж болохгүй.`);
    out[key] = checkValue(value, rule);
  }
  return out;
}

const MIN_PASSWORD = 8;
const passwordRule = { label: 'Нууц үг', type: 'password', raw: true, required: true, min: MIN_PASSWORD, max: 72 };
const pinRule = (label = 'PIN') => ({ label, type: 'pin', raw: true, required: true });

function parseId(value) {
  if (!/^\d{1,10}$/.test(String(value)) || Number(value) > MAX_INT) throw notFound();
  return Number(value);
}

// ?key= шүүлтүүрийг унших. Байхгүй бол undefined.
function queryText(req, key) {
  const value = req.query[key];
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || value.includes('\0')) throw bad('Хайлтын утга буруу байна.');
  return value.trim() || undefined;
}

function queryEnum(req, key, values) {
  const value = queryText(req, key);
  if (value !== undefined && !values.includes(value)) throw bad(`«${key}» шүүлтүүр буруу байна.`);
  return value;
}

function queryBool(req, key) {
  const value = queryEnum(req, key, ['true', 'false']);
  return value === undefined ? undefined : value === 'true';
}

function queryId(req, key) {
  const value = queryText(req, key);
  if (value === undefined) return undefined;
  if (!/^\d{1,10}$/.test(value) || Number(value) > MAX_INT) throw bad(`«${key}» шүүлтүүр буруу байна.`);
  return Number(value);
}

// ?q= хайлт: өгсөн баганууд дээр ILIKE
function searchWhere(req, columns) {
  const q = queryText(req, 'q');
  if (!q) return {};
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  return { [Op.or]: columns.map((c) => ({ [c]: { [Op.iLike]: pattern } })) };
}

function paging(req) {
  const num = (key, def, max) => {
    const n = Number(queryText(req, key) ?? def);
    if (!Number.isInteger(n) || n < 1) throw bad('Хуудаслалт буруу байна.');
    return Math.min(n, max);
  };
  const page = num('page', 1, 100000);
  const limit = num('limit', 20, 100);
  return { page, limit, offset: (page - 1) * limit };
}

const pageResult = (items, total, { page, limit }) => ({
  items, total, page, limit, pages: Math.ceil(total / limit),
});

async function paginate(Model, req, options, map = (rows) => rows) {
  const p = paging(req);
  const { rows, count } = await Model.findAndCountAll({
    distinct: true, ...options, limit: p.limit, offset: p.offset,
  });
  return pageResult(await map(rows), count, p);
}

async function findOr404(Model, id, options, message) {
  const row = await Model.findByPk(parseId(id), options);
  if (!row) throw notFound(message);
  return row;
}

module.exports = {
  validate, MIN_PASSWORD, passwordRule, pinRule, parseId, queryText, queryEnum, queryBool, queryId,
  searchWhere, paging, pageResult, paginate, findOr404,
};
