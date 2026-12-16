const router = require('express').Router();
const { requireAdmin, requireSuperadmin } = require('../../middleware/auth');
const { History, Partner } = require('../../models');
const crud = require('./crud');
const auth = require('./auth');

router.post('/login', ...auth.loginHandler);
router.use('/auth', auth);
router.use(requireAdmin);
router.use('/me', require('./me'));
router.use('/dashboard', require('./dashboard'));
router.use('/members', require('./members'));
router.use('/activities', require('./activities'));
router.use('/registrations', require('./registrations'));
router.use('/partners', crud(Partner, {
  schema: {
    name: { label: 'Байгууллагын нэр', required: true },
    kind: { label: 'Ангилал', max: 100 },
    discount: { label: 'Хөнгөлөлт (%)', type: 'int', min: 0, max: 100 },
    description: { label: 'Тайлбар', long: true, max: 2000 },
    published: { label: 'Нийтлэх', type: 'bool' },
  },
  search: ['name', 'kind'],
  order: [['id', 'ASC']],
  deleted: 'Хамтрагч устгагдлаа.',
}));
router.use('/history', crud(History, {
  schema: {
    year: { label: 'Он', required: true, max: 20 },
    title: { label: 'Гарчиг', required: true },
    text: { label: 'Тайлбар', long: true, max: 5000 },
    sortOrder: { label: 'Дараалал', type: 'int' },
  },
  search: ['year', 'title', 'text'],
  order: [['sortOrder', 'ASC'], ['year', 'ASC'], ['id', 'ASC']],
  deleted: 'Түүхийн мэдээлэл устгагдлаа.',
}));
router.use('/admins', requireSuperadmin, require('./admins'));

module.exports = router;
