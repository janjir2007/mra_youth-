// Зөвхөн локал демо өгөгдөл. Байхгүй мөрийг л нэмнэ, байгаа мөрийг хэзээ ч дарж бичихгүй.
require('./config/env');

if (process.env.NODE_ENV === 'production') {
  console.error('Seed production орчинд ажиллахгүй. Анхны админыг npm run create-admin-аар үүсгэнэ үү.');
  process.exit(1);
}

const { sequelize, Activity, Admin, History, Member, Partner } = require('./models');
const { MEMBER_NO_COUNTER } = require('./config/constants');
const { MIN_PASSWORD } = require('./services/validate');
const { today, addDays } = require('./services/dates');
const data = require('./seedData');

async function seed(transaction) {
  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error('ADMIN_PASSWORD тохируулаагүй байна. backend/.env файлаа шалгана уу.');
  if (password.length < MIN_PASSWORD || password.length > 72) {
    throw new Error(`ADMIN_PASSWORD ${MIN_PASSWORD}-72 тэмдэгт байна.`);
  }

  const added = {};
  const count = (name, created) => { added[name] = (added[name] || 0) + (created ? 1 : 0); };

  let admin = await Admin.findOne({ where: { username: adminUsername }, transaction });
  const adminCreated = !admin;
  if (!admin) {
    admin = Admin.build({ username: adminUsername, name: 'Супер админ', role: 'superadmin' });
    await admin.setPassword(password);
    await admin.save({ transaction });
  }
  count('admins', adminCreated);

  for (const entry of [data.member, data.storeDemo]) {
    const { pin, ...memberData } = entry;
    let member = await Member.findOne({ where: { phone: memberData.phone }, transaction });
    if (!member) {
      if (memberData.memberNo != null) {
        const taken = await Member.findOne({ where: { memberNo: memberData.memberNo }, transaction });
        if (taken) throw new Error(`Гишүүний №${memberData.memberNo} аль хэдийн олгогдсон (${memberData.phone}).`);
      }
      member = Member.build(memberData);
      await member.setPin(pin);
      await member.save({ transaction });
      count('members', true);
    } else count('members', false);
  }

  const day = today();
  for (const { offset, deadlineOffset, ...a } of data.activities) {
    const [, made] = await Activity.findOrCreate({
      where: { code: a.code },
      defaults: {
        ...a,
        date: addDays(day, offset),
        deadline: deadlineOffset === undefined ? null : addDays(day, deadlineOffset),
        published: true,
      },
      transaction,
    });
    count('activities', made);
  }
  for (const p of data.partners) {
    const [, made] = await Partner.findOrCreate({ where: { name: p.name }, defaults: { ...p, published: true }, transaction });
    count('partners', made);
  }
  for (const h of data.history) {
    const [, made] = await History.findOrCreate({ where: { year: h.year, title: h.title }, defaults: h, transaction });
    count('history', made);
  }

  // Seed-ийн №1 гишүүнийг тоолуурт тусгана: дараагийн батлагдсан гишүүн №2 авна
  await sequelize.query(`UPDATE counters SET value = GREATEST(value, (SELECT COALESCE(MAX(member_no), 0) FROM members))
    WHERE name = :name`, { replacements: { name: MEMBER_NO_COUNTER }, transaction });

  console.log('Нэмэгдсэн мөр:', added);
  // Нууц үг .env-д байгаа тул хэвлэхгүй
  console.log(adminCreated
    ? `Супер админ үүслээ: ${adminUsername} (нууц үг: .env ADMIN_PASSWORD)`
    : `Супер админ "${adminUsername}" аль хэдийн байна. Нууц үгийг нь өөрчлөөгүй.`);
}

// Нэг transaction: дундаа алдаа гарвал юу ч нэмэгдэхгүй
sequelize.transaction(seed)
  .catch((err) => {
    const noSchema = ['42P01', '42703'].includes(err.original?.code);
    console.error('Seed алдаа:', noSchema ? 'хүснэгтийн бүтэц бэлэн биш байна. Эхлээд npm run migrate ажиллуулна уу.' : err.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
