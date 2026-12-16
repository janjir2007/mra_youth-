const router = require('express').Router();
const { Admin } = require('../../models');
const { adminLogin } = require('../../services/auth');
const { requireAdmin } = require('../../middleware/auth');
const { adminLoginLimit } = require('../../middleware/loginLimit');

// /api/admin/login болон /api/admin/auth/login хоёулаа энийг хэрэглэнэ (нэг тоолууртай)
const loginHandler = [adminLoginLimit(), async (req, res) => {
  res.json(await adminLogin(Admin, req.body));
}];

router.post('/login', ...loginHandler);
router.get('/me', requireAdmin, (req, res) => res.json(req.admin));

module.exports = router;
module.exports.loginHandler = loginHandler;
