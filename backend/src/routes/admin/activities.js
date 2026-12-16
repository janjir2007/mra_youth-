const router = require('express').Router();
const { sequelize, Activity, Registration } = require('../../models');
const { ACTIVITY_KINDS, PRESET_IMAGES } = require('../../config/constants');
const { receive, saveImage, removeImage } = require('../../middleware/upload');
const { bad, conflict } = require('../../services/errors');
const regs = require('../../services/registrations');
const {
  validate, parseId, queryEnum, queryBool, searchWhere, paginate, findOr404,
} = require('../../services/validate');

const schema = {
  kind: { label: 'Төрөл', enum: ACTIVITY_KINDS, required: true },
  title: { label: 'Нэр', required: true },
  category: { label: 'Ангилал', max: 100 },
  description: { label: 'Тайлбар', long: true, max: 5000 },
  host: { label: 'Инженер / багш' },
  company: { label: 'Байгууллага' },
  date: { label: 'Огноо', type: 'date', required: true },
  deadline: { label: 'Бүртгэл хаагдах өдөр', type: 'date', nullable: true },
  time: { label: 'Цаг', type: 'time' },
  days: { label: 'Хоног', type: 'int', min: 1, max: 365, nullable: true },
  place: { label: 'Байршил' },
  capacity: { label: 'Суудал', type: 'int', min: 1, max: 100000, required: true },
  topics: { label: 'Хөтөлбөр', type: 'lines' },
  // Бэлэн баннер сонгох эсвэл хоослох. Файл оруулах бол POST /:id/image.
  image: { label: 'Зураг', enum: ['', ...PRESET_IMAGES] },
  published: { label: 'Нийтлэх', type: 'bool' },
  teamSize: { label: 'Багийн хэмжээ', type: 'int', min: 2, max: 100, nullable: true },
};

function checkShape(a) {
  if (a.deadline && a.deadline > a.date) throw bad('Бүртгэл хаагдах өдөр арга хэмжээний огнооноос хойш байж болохгүй.');
  if (a.teamSize && a.capacity < a.teamSize) throw bad('Суудлын тоо багийн хэмжээнээс бага байж болохгүй.');
}

router.get('/', async (req, res) => {
  const kind = queryEnum(req, 'kind', ACTIVITY_KINDS);
  const published = queryBool(req, 'published');
  res.json(await paginate(Activity, req, {
    where: {
      ...searchWhere(req, ['title', 'category', 'host', 'company', 'place']),
      ...(kind && { kind }),
      ...(published !== undefined && { published }),
    },
    order: [['date', 'DESC'], ['id', 'DESC']],
  }, (rows) => regs.withSeats(rows)));
});

router.get('/:id', async (req, res) => res.json(await regs.withSeats(await findOr404(Activity, req.params.id, undefined, 'Арга хэмжээ олдсонгүй.'))));

router.post('/', async (req, res) => {
  const data = validate(req.body, schema);
  checkShape({ deadline: null, teamSize: null, ...data });
  res.status(201).json(await regs.withSeats(await Activity.create(data)));
});

// Түгжээд засна: суудал багасгах, багийн хэмжээ өөрчлөхийг бүртгэлтэй зэрэгцүүлэхгүй
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const data = validate(req.body, schema, { partial: true });
  let oldImage;
  const activity = await sequelize.transaction(async (transaction) => {
    const a = await regs.lockActivity(id, transaction);
    const next = { ...a.get({ plain: true }), ...data };
    checkShape(next);
    const count = (await regs.activeCounts([a.id], transaction))[a.id] || 0;
    if ('teamSize' in data && (data.teamSize ?? null) !== (a.teamSize ?? null)
      && await Registration.count({ where: { activityId: a.id }, transaction })) {
      throw conflict('Бүртгэлтэй арга хэмжээний багийн хэмжээг өөрчлөх боломжгүй.');
    }
    if (next.capacity < count * regs.seatsPer(next)) {
      throw conflict(`Суудлын тоо одоо эзлэгдсэн суудлаас (${count * regs.seatsPer(next)}) бага байж болохгүй.`);
    }
    if ('image' in data && data.image !== a.image) oldImage = a.image;
    return a.update(data, { transaction });
  });
  await removeImage(oldImage);
  res.json(await regs.withSeats(activity));
});

router.put('/:id/published', async (req, res) => {
  const { published } = validate(req.body, { published: { label: 'Нийтлэх', type: 'bool', required: true } });
  const activity = await findOr404(Activity, req.params.id, undefined, 'Арга хэмжээ олдсонгүй.');
  res.json(await regs.withSeats(await activity.update({ published })));
});

router.delete('/:id', async (req, res) => {
  const activity = await findOr404(Activity, req.params.id, undefined, 'Арга хэмжээ олдсонгүй.');
  if (await Registration.count({ where: { activityId: activity.id } })) {
    throw conflict('Бүртгэлтэй арга хэмжээг устгах боломжгүй. Оронд нь нийтлэлээс хасаж нууна уу.');
  }
  await activity.destroy();
  await removeImage(activity.image);
  res.json({ message: 'Арга хэмжээ устгагдлаа.' });
});

router.post('/:id/image', receive, async (req, res) => {
  const activity = await findOr404(Activity, req.params.id, undefined, 'Арга хэмжээ олдсонгүй.');
  const old = activity.image;
  await activity.update({ image: await saveImage(req.file) });
  await removeImage(old);
  res.json(await regs.withSeats(activity));
});

router.delete('/:id/image', async (req, res) => {
  const activity = await findOr404(Activity, req.params.id, undefined, 'Арга хэмжээ олдсонгүй.');
  const old = activity.image;
  await activity.update({ image: '' });
  await removeImage(old);
  res.json(await regs.withSeats(activity));
});

module.exports = router;
