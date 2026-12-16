const router = require('express').Router();
const { sequelize, Activity, Member, Registration } = require('../../models');
const { TIERS } = require('../../config/constants');
const { requireMember, requireApproved } = require('../../middleware/auth');
const { signToken } = require('../../services/auth');
const { bad } = require('../../services/errors');
const regs = require('../../services/registrations');
const {
  validate, pinRule, parseId, queryEnum, paginate,
} = require('../../services/validate');

// ROAD_YOUTH_App.html бүртгэлийн маягтын хязгаарууд
const memberFields = {
  name: { label: 'Овог, нэр', min: 3, max: 60 },
  role: { label: 'Мэргэжил / чиглэл', min: 1, max: 70 },
  company: { label: 'Байгууллага', max: 80 },
  city: { label: 'Хот / аймаг', min: 1, max: 60 },
};

router.get('/me', requireMember, (req, res) => res.json(req.member));

router.put('/me', requireMember, async (req, res) => {
  res.json(await req.member.update(validate(req.body, memberFields, { partial: true })));
});

// Бусад төхөөрөмж гарна; энэ төхөөрөмж шинэ token-оор үргэлжилнэ
router.put('/me/pin', requireMember, async (req, res) => {
  const { currentPin, newPin } = validate(req.body, {
    currentPin: { label: 'Одоогийн PIN', required: true, raw: true, max: 20 },
    newPin: pinRule('Шинэ PIN'),
  });
  // 401 биш 400: 401 нь аппыг системээс гаргадаг
  if (!await req.member.checkPin(currentPin)) throw bad('Одоогийн PIN буруу байна.');
  if (currentPin === newPin) throw bad('Шинэ PIN одоогийнхоос өөр байх ёстой.');
  await req.member.setPin(newPin);
  await req.member.save();
  res.json({ message: 'PIN солигдлоо.', token: signToken(req.member, 'member') });
});

// Бүртгэлүүд нь хамт устна (FK CASCADE). Гишүүний дугаар дахин олгогдохгүй.
router.delete('/me', requireMember, async (req, res) => {
  const { pin } = validate(req.body ?? {}, { pin: { label: 'PIN', required: true, raw: true, max: 20 } });
  if (!await req.member.checkPin(pin)) throw bad('PIN буруу байна.');
  await sequelize.transaction(async (transaction) => {
    await Registration.destroy({ where: { memberId: req.member.id }, transaction });
    await req.member.destroy({ transaction });
  });
  res.json({ message: 'Бүртгэл устгагдлаа.' });
});

// adminNote-г зориуд харуулна: гишүүн татгалзсан шалтгаанаа мэдэх ёстой
router.get('/registrations', requireMember, async (req, res) => {
  res.json(await paginate(Registration, req, {
    where: { memberId: req.member.id },
    include: [{ model: Activity, as: 'activity', attributes: ['id', 'kind', 'title', 'category', 'date', 'time', 'place', 'image', 'teamSize'] }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
  }));
});

router.post('/registrations', requireMember, async (req, res) => {
  const data = validate(req.body, {
    activityId: { label: 'Арга хэмжээ', type: 'int', min: 1, required: true },
    teamName: { label: 'Багийн нэр', max: 100 },
    players: { label: 'Тоглогчид', type: 'players' },
  });
  res.status(201).json(await regs.register(req.member, data));
});

router.delete('/registrations/:id', requireMember, async (req, res) => {
  await regs.cancel(req.member, parseId(req.params.id));
  res.json({ message: 'Бүртгэл цуцлагдлаа.' });
});

// Батлагдсан гишүүдийн жагсаалт. Утас, хот зэрэг хувийн мэдээллийг хэзээ ч гаргахгүй.
router.get('/members', requireMember, requireApproved, async (req, res) => {
  const tier = queryEnum(req, 'tier', TIERS);
  res.json(await paginate(Member, req, {
    where: { status: 'approved', ...(tier && { tier }) },
    attributes: ['id', 'name', 'role', 'company', 'memberNo', 'tier'],
    order: [['memberNo', 'ASC'], ['id', 'ASC']],
  }, (rows) => rows.map(({ id, name, role, company, memberNo, tier: t }) => ({
    id, name, role, company, memberNo, tier: t,
  }))));
});

module.exports = router;
module.exports.memberFields = memberFields;
