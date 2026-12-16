const router = require('express').Router();
const { signToken } = require('../../services/auth');
const { bad } = require('../../services/errors');
const { validate, passwordRule } = require('../../services/validate');

router.put('/password', async (req, res) => {
  const { currentPassword, newPassword } = validate(req.body, {
    currentPassword: { label: 'Одоогийн нууц үг', required: true, raw: true },
    newPassword: { ...passwordRule, label: 'Шинэ нууц үг' },
  });
  // 401 биш 400: 401 нь админ панелийг системээс гаргадаг
  if (!await req.admin.checkPassword(currentPassword)) throw bad('Одоогийн нууц үг буруу байна.');
  if (currentPassword === newPassword) throw bad('Шинэ нууц үг одоогийнхоос өөр байх ёстой.');
  await req.admin.setPassword(newPassword);
  await req.admin.save();
  // Бусад төхөөрөмж гарна; энэ төхөөрөмж шинэ token-оор үргэлжилнэ
  res.json({ message: 'Нууц үг солигдлоо.', token: signToken(req.admin, 'admin') });
});

module.exports = router;
