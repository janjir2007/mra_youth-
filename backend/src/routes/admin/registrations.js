const router = require('express').Router();
const { Activity, Member, Registration } = require('../../models');
const {
  ACTIVITY_KINDS, ACTIVITY_KIND_LABELS, REG_STATUSES, REG_STATUS_LABELS,
} = require('../../config/constants');
const regs = require('../../services/registrations');
const { sendCsv } = require('../../services/csv');
const { today: ubDate } = require('../../services/dates');
const {
  validate, parseId, queryEnum, queryId, searchWhere, paginate, findOr404,
} = require('../../services/validate');

const regInclude = [
  { model: Member, as: 'member', attributes: ['id', 'name', 'phone', 'memberNo', 'tier', 'status'] },
  { model: Activity, as: 'activity', attributes: ['id', 'kind', 'title', 'date', 'teamSize'] },
];

function listOptions(req) {
  const kind = queryEnum(req, 'kind', ACTIVITY_KINDS);
  const activityId = queryId(req, 'activityId');
  const status = queryEnum(req, 'status', REG_STATUSES);
  return {
    where: {
      ...searchWhere(req, ['teamName', '$member.name$', '$member.phone$', '$activity.title$']),
      ...(kind && { '$activity.kind$': kind }),
      ...(activityId && { activityId }),
      ...(status && { status }),
    },
    include: regInclude,
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
  };
}

router.get('/', async (req, res) => res.json(await paginate(Registration, req, listOptions(req))));

router.get('/export', async (req, res) => {
  const rows = await Registration.findAll(listOptions(req));
  sendCsv(res, 'registrations.csv', [
    ['ID', 'Огноо', 'Төрөл', 'Арга хэмжээ', 'Арга хэмжээний огноо', 'Гишүүн', 'Утас', 'Гишүүний №', 'Багийн нэр', 'Тоглогчид', 'Төлөв', 'Админы тайлбар'],
    ...rows.map((r) => [
      r.id, ubDate(r.createdAt), ACTIVITY_KIND_LABELS[r.activity.kind], r.activity.title, r.activity.date,
      r.member.name, r.member.phone, r.member.memberNo ?? '', r.teamName,
      r.players.map((p) => (p.gameId ? `${p.name} (${p.gameId})` : p.name)).join('; '),
      REG_STATUS_LABELS[r.status], r.adminNote,
    ]),
  ]);
});

router.get('/:id', async (req, res) => res.json(await findOr404(Registration, req.params.id, { include: regInclude }, 'Бүртгэл олдсонгүй.')));

const noteSchema = { adminNote: { label: 'Админы тайлбар', long: true, max: 2000 } };

function review(status) {
  return async (req, res) => {
    const { adminNote } = validate(req.body ?? {}, noteSchema);
    const reg = await regs.review(parseId(req.params.id), status, adminNote);
    res.json(await Registration.findByPk(reg.id, { include: regInclude }));
  };
}
router.post('/:id/approve', review('approved'));
router.post('/:id/reject', review('rejected'));

router.delete('/:id', async (req, res) => {
  const reg = await findOr404(Registration, req.params.id, undefined, 'Бүртгэл олдсонгүй.');
  await reg.destroy();
  res.json({ message: 'Бүртгэл устгагдлаа.' });
});

module.exports = router;
module.exports.regInclude = regInclude;
