// reference/ROAD_YOUTH_Admin.html, ROAD_YOUTH_App.html-аас авсан утгууд
module.exports = {
  ADMIN_ROLES: ['superadmin', 'staff'],
  MEMBER_STATUSES: ['pending', 'approved', 'rejected'],
  MEMBER_STATUS_LABELS: { pending: 'Хүлээгдэж байна', approved: 'Батлагдсан', rejected: 'Татгалзсан' },
  TIERS: ['basic', 'plus', 'gold'],
  // HTML-ийн events / courses / workshops / meetings
  ACTIVITY_KINDS: ['event', 'course', 'workshop', 'meeting'],
  ACTIVITY_KIND_LABELS: { event: 'Арга хэмжээ', course: 'Сургалт', workshop: 'Workshop', meeting: 'Оюутны уулзалт' },
  // HTML-ийн бэлэн баннерууд (event: mlbb/research, course: cad/tender). Upload хийсэн зураг /uploads/... байна.
  PRESET_IMAGES: ['mlbb', 'research', 'cad', 'tender'],
  REG_STATUSES: ['pending', 'approved', 'rejected'],
  REG_STATUS_LABELS: { pending: 'Хүлээгдэж байна', approved: 'Батлагдсан', rejected: 'Татгалзсан' },
  MEMBER_NO_COUNTER: 'memberNo',
};
