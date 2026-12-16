const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const { ApiError } = require('./errors');
const { validate, pinRule } = require('./validate');

// Хэрэглэгч олдоогүй үед ч bcrypt ажиллуулж, хариу өгөх хугацааг ижил болгоно
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 10);

// Хүчинтэй хугацаа: гишүүн утсан дээрээ удаан нэвтэрсэн хэвээр байна, админ 7 хоног.
// Хугацаанаас өмнө ч tokenVersion (PIN солих, PIN шинэчлэх, устгах) хуучин token-г шууд хаана.
const TOKEN_TTL = { admin: '7d', member: '90d' };

// type: 'admin' | 'member'. Нэг төрлийн token нөгөө талд хүчингүй.
const signToken = (user, type) => jwt.sign({ id: user.id, type, v: user.tokenVersion }, jwtSecret, { algorithm: 'HS256', expiresIn: TOKEN_TTL[type] });

function verifyToken(token, type) {
  try {
    const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    return payload.type === type ? payload : null;
  } catch {
    return null;
  }
}

async function adminLogin(Admin, body) {
  const { username, password } = validate(body, {
    username: { label: 'Нэвтрэх нэр', required: true },
    password: { label: 'Нууц үг', required: true, raw: true },
  });
  const admin = await Admin.findOne({ where: { username: username.toLowerCase() } });
  const ok = admin ? await admin.checkPassword(password) : await bcrypt.compare(password, DUMMY_HASH);
  if (!admin || !ok) throw new ApiError(401, 'Нэвтрэх нэр эсвэл нууц үг буруу байна.');
  if (!admin.active) throw new ApiError(403, 'Таны эрх идэвхгүй байна.');
  return { token: signToken(admin, 'admin'), admin };
}

// Хүлээгдэж буй, татгалзсан гишүүн ч нэвтэрч төлөвөө харна
async function memberLogin(Member, body) {
  const { phone, pin } = validate(body, {
    phone: { label: 'Утас', required: true, max: 20 },
    pin: { ...pinRule(), type: 'string', max: 20 },
  });
  const member = await Member.findOne({ where: { phone } });
  const ok = member ? await member.checkPin(pin) : await bcrypt.compare(pin, DUMMY_HASH);
  if (!member || !ok) throw new ApiError(401, 'Утас эсвэл PIN буруу байна.');
  return { token: signToken(member, 'member'), member };
}

module.exports = { adminLogin, memberLogin, signToken, verifyToken, TOKEN_TTL };
