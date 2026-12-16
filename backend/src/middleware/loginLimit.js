const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// Тоолуур санах ойд байна: сервер дахин асахад тэглэгдэнэ. Амжилттай нэвтрэлт тоологдохгүй.
const MIN = 60 * 1000;

const limiter = ({ windowMs, limit, key, message, countSuccess = false }) => rateLimit({
  windowMs,
  limit,
  skipSuccessfulRequests: !countSuccess,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: key,
  handler: (req, res) => res.status(429).json({ message }),
});

const ip = (req) => ipKeyGenerator(req.ip);
// services/auth.js-тэй ижил утга: зай, тэмдэгтээр хязгаарыг тойрохгүй
const phone = (req) => String(req.body?.phone ?? '').replace(/\D/g, '').slice(0, 20);

// Админ: IP + нэвтрэх нэр, 15 минутад 10 буруу оролдлого
exports.adminLoginLimit = () => limiter({
  windowMs: 15 * MIN,
  limit: 10,
  key: (req) => `${ip(req)}|${String(req.body?.username ?? '').trim().toLowerCase().slice(0, 255)}`,
  message: 'Нэвтрэх оролдлого хэт олон байна. 15 минутын дараа дахин оролдоно уу.',
});

// Гишүүн: 6 оронтой PIN амархан таагдана.
// 1) IP + утас: 15 минутад 10 буруу оролдлого
// 2) Утас (бүх IP нийлээд): 1 цагт 30 буруу оролдлого — олон IP-ээс таахыг хаана
exports.memberLoginLimits = () => [
  limiter({
    windowMs: 15 * MIN,
    limit: 10,
    key: (req) => `${ip(req)}|${phone(req)}`,
    message: 'Нэвтрэх оролдлого хэт олон байна. 15 минутын дараа дахин оролдоно уу.',
  }),
  limiter({
    windowMs: 60 * MIN,
    limit: 30,
    key: (req) => `phone|${phone(req)}`,
    message: 'Энэ дугаараар нэвтрэх оролдлого хэт олон байна. 1 цагийн дараа дахин оролдоно уу.',
  }),
];

// Бүртгүүлэх: IP тус бүрд 1 цагт 10 оролдлого (амжилттай нь ч тоологдоно)
exports.signupLimit = () => limiter({
  windowMs: 60 * MIN,
  limit: 10,
  countSuccess: true,
  key: ip,
  message: 'Бүртгүүлэх оролдлого хэт олон байна. 1 цагийн дараа дахин оролдоно уу.',
});
