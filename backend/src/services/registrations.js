const { Op } = require('sequelize');
const { sequelize, Activity, Registration } = require('../models');
const { bad, conflict, forbidden, notFound } = require('./errors');
const { clock, today, hasStarted } = require('./dates');

const ACTIVE = { [Op.ne]: 'rejected' };

// Ганцаарчилсан бүртгэл 1, баг teamSize суудал эзэлнэ
const seatsPer = (activity) => activity.teamSize || 1;

// Хүлээгдэж буй болон батлагдсан бүртгэл суудал эзэлнэ: { activityId: тоо }
async function activeCounts(activityIds, transaction) {
  if (!activityIds.length) return {};
  const rows = await Registration.findAll({
    attributes: ['activityId', [sequelize.fn('COUNT', sequelize.col('id')), 'n']],
    where: { activityId: activityIds, status: ACTIVE },
    group: ['activityId'],
    raw: true,
    transaction,
  });
  return Object.fromEntries(rows.map((r) => [r.activityId, Number(r.n)]));
}

// Бүртгэл нээлттэй: нийтлэгдсэн, эхлээгүй (цагтай бол тэр цагт хаагдана, цаггүй бол өдөр дуусахад),
// бүртгэл хаагдах өдөр нь өнгөрөөгүй (тэр өдөр шөнө дунд хүртэл, гэхдээ эхлэх цагаас хэтрэхгүй).
const isOpen = (a, now = clock.now()) => a.published && !hasStarted(a, now) && (!a.deadline || a.deadline >= today(now));

// Үйл ажиллагаа бүрт usedSeats, freeSeats, registrationOpen нэмнэ
async function withSeats(activities, transaction) {
  const list = Array.isArray(activities) ? activities : [activities];
  const counts = await activeCounts(list.map((a) => a.id), transaction);
  const now = clock.now();
  const out = list.map((a) => {
    const usedSeats = (counts[a.id] || 0) * seatsPer(a);
    return {
      ...a.toJSON(),
      usedSeats,
      freeSeats: Math.max(0, a.capacity - usedSeats),
      registrationOpen: isOpen(a, now),
    };
  });
  return Array.isArray(activities) ? out : out[0];
}

// Үйл ажиллагааны мөрийг түгжинэ: суудал, давхардлыг зэрэг ирсэн хүсэлтүүд нэг нэгээр шалгана
async function lockActivity(id, transaction) {
  const activity = await Activity.findByPk(id, { lock: transaction.LOCK.UPDATE, transaction });
  if (!activity) throw notFound('Арга хэмжээ олдсонгүй.');
  return activity;
}

// reg-ийг идэвхтэй (rejected биш) болгоход шалгах зүйлс. Үйл ажиллагаа түгжигдсэн байх ёстой.
async function assertCanHold(activity, reg, transaction) {
  const others = await Registration.findAll({
    where: { activityId: activity.id, status: ACTIVE, ...(reg.id && { id: { [Op.ne]: reg.id } }) },
    transaction,
  });
  if (others.some((o) => o.memberId === reg.memberId)) {
    throw conflict('Энэ гишүүн энэ арга хэмжээнд аль хэдийн бүртгүүлсэн байна.');
  }
  if (activity.teamSize) {
    const name = reg.teamName.trim().toLowerCase();
    if (others.some((o) => o.teamName.trim().toLowerCase() === name)) {
      throw conflict('Ийм нэртэй баг энэ арга хэмжээнд аль хэдийн бүртгэгдсэн байна.');
    }
  }
  if ((others.length + 1) * seatsPer(activity) > activity.capacity) {
    throw conflict('Суудал хүрэлцэхгүй байна.');
  }
}

function checkTeam(activity, { teamName = '', players = [] }) {
  if (!activity.teamSize) {
    if (teamName || players.length) throw bad('Энэ арга хэмжээнд ганцаарчлан бүртгүүлнэ. Багийн мэдээлэл оруулахгүй.');
    return { teamName: '', players: [] };
  }
  if (!teamName) throw bad('Багийн нэрээ оруулна уу.');
  if (players.length !== activity.teamSize) {
    throw bad(`Баг ахлагчаа оруулаад яг ${activity.teamSize} тоглогчтой байна.`);
  }
  return { teamName, players };
}

// Гишүүн өөрөө бүртгүүлэх
async function register(member, data) {
  if (member.status !== 'approved') {
    throw forbidden(member.status === 'rejected'
      ? 'Таны гишүүнчлэлийн хүсэлтээс татгалзсан тул бүртгүүлэх боломжгүй.'
      : 'Гишүүнчлэл тань батлагдсаны дараа бүртгүүлэх боломжтой.');
  }
  return sequelize.transaction(async (transaction) => {
    const activity = await lockActivity(data.activityId, transaction);
    if (!activity.published) throw notFound('Арга хэмжээ олдсонгүй.');
    if (!isOpen(activity)) throw conflict('Энэ арга хэмжээний бүртгэл хаагдсан байна.');
    const reg = { memberId: member.id, activityId: activity.id, status: 'pending', ...checkTeam(activity, data) };
    await assertCanHold(activity, reg, transaction);
    return Registration.create(reg, { transaction });
  });
}

// Админ батлах / татгалзах. Татгалзсаныг дахин батлахад суудал, давхардлыг дахин шалгана.
async function review(id, status, adminNote) {
  const found = await Registration.findByPk(id);
  if (!found) throw notFound('Бүртгэл олдсонгүй.');
  return sequelize.transaction(async (transaction) => {
    const activity = await lockActivity(found.activityId, transaction);
    const reg = await Registration.findByPk(id, { transaction });
    if (!reg) throw notFound('Бүртгэл олдсонгүй.');
    if (reg.status === status) {
      throw conflict(status === 'approved' ? 'Энэ бүртгэл аль хэдийн батлагдсан байна.' : 'Энэ бүртгэлээс аль хэдийн татгалзсан байна.');
    }
    if (reg.status === 'rejected') await assertCanHold(activity, reg, transaction);
    reg.status = status;
    if (adminNote !== undefined) reg.adminNote = adminNote;
    return reg.save({ transaction });
  });
}

// Гишүүн өөрийн бүртгэлийг арга хэмжээ эхлэх хүртэл цуцална (цагтай бол тэр цаг, цаггүй бол өдрийн төгсгөл)
async function cancel(member, id) {
  const found = await Registration.findOne({ where: { id, memberId: member.id } });
  if (!found) throw notFound('Бүртгэл олдсонгүй.');
  await sequelize.transaction(async (transaction) => {
    const activity = await lockActivity(found.activityId, transaction);
    if (hasStarted(activity)) throw conflict('Арга хэмжээ эхэлсэн эсвэл өнгөрсөн тул бүртгэлийг цуцлах боломжгүй.');
    await Registration.destroy({ where: { id, memberId: member.id }, transaction });
  });
}

module.exports = { seatsPer, activeCounts, withSeats, isOpen, lockActivity, register, review, cancel };
