const router = require('express').Router();

router.use('/auth', require('./auth'));
router.use(require('./public'));
router.use(require('./me'));

module.exports = router;
