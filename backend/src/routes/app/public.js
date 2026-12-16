const router = require('express').Router();
const { Op } = require('sequelize');
const { Activity, History, Partner, Registration } = require('../../models');
const { ACTIVITY_KINDS } = require('../../config/constants');
const { optionalMember } = require('../../middleware/auth');
const regs = require('../../services/registrations');
const { today } = require('../../services/dates');
const { notFound } = require('../../services/errors');
const {
  queryText, queryEnum, parseId, paginate,
} = require('../../services/validate');

// Зөвхөн нийтлэгдсэн. ?when=upcoming (өнөөдөр болон хойшхи) | past (өнгөрсөн) — аппын "Удахгүй / Өнгөрсөн".
// Эхлэх цаг нь өнгөрсөн ч тухайн өдөр дуустал "Удахгүй"-д үлдэнэ (бүртгэл нь хаагдсан байж болно)
router.get('/activities', async (req, res) => {
  const kind = queryEnum(req, 'kind', ACTIVITY_KINDS);
  const category = queryText(req, 'category');
  const when = queryEnum(req, 'when', ['upcoming', 'past']);
  const day = today();
  res.json(await paginate(Activity, req, {
    where: {
      published: true,
      ...(kind && { kind }),
      ...(category && { category }),
      ...(when && { date: when === 'upcoming' ? { [Op.gte]: day } : { [Op.lt]: day } }),
    },
    order: when === 'past' ? [['date', 'DESC'], ['id', 'DESC']] : [['date', 'ASC'], ['id', 'ASC']],
  }, (rows) => regs.withSeats(rows)));
});

// Гишүүний token ирвэл тухайн гишүүний хамгийн сүүлийн бүртгэлийг (myRegistration) хамт буцаана
router.get('/activities/:id', optionalMember, async (req, res) => {
  const activity = await Activity.findOne({ where: { id: parseId(req.params.id), published: true } });
  if (!activity) throw notFound('Арга хэмжээ олдсонгүй.');
  const out = await regs.withSeats(activity);
  if (req.member) {
    out.myRegistration = await Registration.findOne({
      where: { activityId: activity.id, memberId: req.member.id },
      order: [['createdAt', 'DESC'], ['id', 'DESC']],
    });
  }
  res.json(out);
});

router.get('/partners', async (req, res) => {
  res.json(await paginate(Partner, req, { where: { published: true }, order: [['id', 'ASC']] }));
});

router.get('/history', async (req, res) => {
  res.json(await paginate(History, req, { order: [['sortOrder', 'ASC'], ['year', 'ASC'], ['id', 'ASC']] }));
});

module.exports = router;
