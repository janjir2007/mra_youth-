const router = require('express').Router();
const { Op } = require('sequelize');
const { Member } = require('../../models');
const { MEMBER_STATUSES, MEMBER_STATUS_LABELS, TIERS } = require('../../config/constants');
const { approveMember, rejectMember, withMemberLock } = require('../../services/members');
const { sendCsv } = require('../../services/csv');
const { today: ubDate } = require('../../services/dates');
const { memberFields } = require('../app/me');
const {
  validate, pinRule, parseId, queryText, queryEnum, searchWhere, paginate, findOr404,
} = require('../../services/validate');

function listOptions(req) {
  const status = queryEnum(req, 'status', MEMBER_STATUSES);
  const tier = queryEnum(req, 'tier', TIERS);
  const q = queryText(req, 'q');
  const search = searchWhere(req, ['name', 'phone', 'role', 'company', 'city']);
  // Гишүүний дугаараар хайх: ?q=12
  if (q && /^\d{1,9}$/.test(q)) search[Op.or].push({ memberNo: Number(q) });
  return {
    where: { ...search, ...(status && { status }), ...(tier && { tier }) },
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
  };
}

router.get('/', async (req, res) => res.json(await paginate(Member, req, listOptions(req))));

router.get('/export', async (req, res) => {
  const rows = await Member.findAll(listOptions(req));
  sendCsv(res, 'members.csv', [
    ['ID', 'Овог, нэр', 'Утас', 'Мэргэжил', 'Байгууллага', 'Хот / аймаг', 'Гишүүний №', 'Карт', 'Төлөв', 'Бүртгүүлсэн'],
    ...rows.map((m) => [
      m.id, m.name, m.phone, m.role, m.company, m.city, m.memberNo ?? '', m.tier.toUpperCase(),
      MEMBER_STATUS_LABELS[m.status], ubDate(m.createdAt),
    ]),
  ]);
});

router.get('/:id', async (req, res) => res.json(await findOr404(Member, req.params.id, undefined, 'Гишүүн олдсонгүй.')));

// Төлөв, карт, дугаарыг энд өөрчлөхгүй: тусдаа үйлдлүүдтэй
router.put('/:id', async (req, res) => {
  const member = await findOr404(Member, req.params.id, undefined, 'Гишүүн олдсонгүй.');
  const data = validate(req.body, { ...memberFields, phone: { label: 'Утас', type: 'phone' } }, { partial: true });
  res.json(await member.update(data));
});

router.post('/:id/approve', async (req, res) => res.json(await approveMember(parseId(req.params.id))));
router.post('/:id/reject', async (req, res) => res.json(await rejectMember(parseId(req.params.id))));

// SMS-ээр сэргээх боломжгүй тул админ шинэ PIN тавина. tokenVersion нэмэгдэж бүх төхөөрөмжөөс гарна.
router.post('/:id/reset-pin', async (req, res) => {
  const { pin } = validate(req.body, { pin: pinRule('Шинэ PIN') });
  await withMemberLock(parseId(req.params.id), async (member, transaction) => {
    await member.setPin(pin);
    await member.save({ transaction });
  });
  res.json({ message: 'PIN шинэчлэгдлээ. Гишүүн бүх төхөөрөмжөөс гарсан.' });
});

router.put('/:id/tier', async (req, res) => {
  const { tier } = validate(req.body, { tier: { label: 'Карт', enum: TIERS, required: true } });
  const member = await withMemberLock(parseId(req.params.id), (m, transaction) => m.update({ tier }, { transaction }));
  res.json(member);
});

// Бүртгэлүүд нь хамт устна (FK CASCADE). Дугаар нь дахин олгогдохгүй.
router.delete('/:id', async (req, res) => {
  const member = await findOr404(Member, req.params.id, undefined, 'Гишүүн олдсонгүй.');
  await member.destroy();
  res.json({ message: 'Гишүүн устгагдлаа.' });
});

module.exports = router;
