const { Admin, Member } = require('../models');
const { verifyToken } = require('../services/auth');
const { ApiError, forbidden } = require('../services/errors');

async function load(req, Model, type) {
  const [scheme = '', token] = (req.headers.authorization || '').split(' ');
  if (scheme.toLowerCase() !== 'bearer' || !token) return null;
  const payload = verifyToken(token, type);
  if (!payload) return null;
  // Хүсэлт бүрт DB-ээс шалгана: устгасан гишүүн, идэвхгүй админ, хуучин token шууд хаагдана
  const user = await Model.findByPk(payload.id);
  if (!user || payload.v !== user.tokenVersion) return null;
  if (type === 'admin' && !user.active) return null;
  return user;
}

async function requireAdmin(req, res, next) {
  req.admin = await load(req, Admin, 'admin');
  if (!req.admin) throw new ApiError(401, 'Админ эрхээр нэвтэрнэ үү.');
  next();
}

function requireSuperadmin(req, res, next) {
  if (req.admin.role !== 'superadmin') throw forbidden('Зөвхөн супер админ энэ үйлдлийг хийнэ.');
  next();
}

async function requireMember(req, res, next) {
  req.member = await load(req, Member, 'member');
  if (!req.member) throw new ApiError(401, 'Гишүүний эрхээр нэвтэрнэ үү.');
  next();
}

function requireApproved(req, res, next) {
  if (req.member.status !== 'approved') throw forbidden('Энэ хэсгийг зөвхөн батлагдсан гишүүд үзнэ.');
  next();
}

// Token байвал req.member тавина, байхгүй эсвэл хүчингүй бол зочин хэвээр
async function optionalMember(req, res, next) {
  req.member = await load(req, Member, 'member');
  next();
}

module.exports = { requireAdmin, requireSuperadmin, requireMember, requireApproved, optionalMember };
