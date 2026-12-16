const router = require('express').Router();
const { Member } = require('../../models');
const { memberLogin, signToken } = require('../../services/auth');
const { memberLoginLimits, signupLimits } = require('../../middleware/loginLimit');
const { conflict } = require('../../services/errors');
const { validate, pinRule } = require('../../services/validate');
const { memberFields } = require('./me');

// Шинэ гишүүн 'pending' төлөвтэй үүснэ. status, tier, memberNo-г клиент тавьж чадахгүй (schema-д байхгүй).
router.post('/signup', ...signupLimits(), async (req, res) => {
  const { pin, ...data } = validate(req.body, {
    ...memberFields,
    name: { ...memberFields.name, required: true },
    role: { ...memberFields.role, required: true },
    city: { ...memberFields.city, required: true },
    phone: { label: 'Утас', type: 'phone', required: true },
    pin: pinRule('PIN'),
  });
  if (await Member.findOne({ where: { phone: data.phone } })) {
    throw conflict('Энэ утас аль хэдийн бүртгэгдсэн байна. Нэвтрэх хэсгийг ашиглаарай.');
  }
  const member = Member.build({ ...data, status: 'pending', tier: 'basic', memberNo: null });
  await member.setPin(pin);
  await member.save();
  res.status(201).json({ token: signToken(member, 'member'), member });
});

router.post('/login', ...memberLoginLimits(), async (req, res) => {
  res.json(await memberLogin(Member, req.body));
});

module.exports = router;
