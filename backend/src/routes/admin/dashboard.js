const router = require('express').Router();
const { Activity, Member, Registration } = require('../../models');
const { regInclude } = require('./registrations');

// ROAD_YOUTH_Admin.html dashboard()
router.get('/', async (req, res) => {
  const [totalMembers, pendingMembers, pendingRegistrations, publishedWorkshops, publishedCourses, newMembers, newRegs] = await Promise.all([
    Member.count(),
    Member.count({ where: { status: 'pending' } }),
    Registration.count({ where: { status: 'pending' } }),
    Activity.count({ where: { kind: 'workshop', published: true } }),
    Activity.count({ where: { kind: 'course', published: true } }),
    Member.findAll({ where: { status: 'pending' }, order: [['createdAt', 'DESC'], ['id', 'DESC']], limit: 5 }),
    Registration.findAll({ where: { status: 'pending' }, include: regInclude, order: [['createdAt', 'DESC'], ['id', 'DESC']], limit: 5 }),
  ]);
  res.json({
    totalMembers,
    pendingMembers,
    pendingRegistrations,
    publishedWorkshops,
    publishedCourses,
    newestPendingMembers: newMembers,
    newestPendingRegistrations: newRegs,
  });
});

module.exports = router;
