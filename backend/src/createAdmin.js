// Production дээр анхны superadmin үүсгэнэ. Seed ажиллуулахгүй.
// Хэрэглээ: npm run create-admin -- <username> <password> ["Нэр"]
require('./config/env');
const { sequelize, Admin } = require('./models');
const { MIN_PASSWORD } = require('./services/validate');

async function main() {
  const [username, password, name = 'Супер админ'] = process.argv.slice(2);
  if (!username || !password) {
    throw new Error('Хэрэглээ: npm run create-admin -- <username> <password> ["Нэр"]');
  }
  if (password.length < MIN_PASSWORD || password.length > 72) {
    throw new Error(`Нууц үг ${MIN_PASSWORD}-72 тэмдэгт байна.`);
  }
  if (await Admin.findOne({ where: { username: username.trim().toLowerCase() } })) {
    throw new Error(`"${username}" нэртэй админ аль хэдийн байна.`);
  }
  const admin = Admin.build({ username, name, role: 'superadmin' });
  await admin.setPassword(password);
  await admin.save();
  console.log(`Супер админ үүслээ: ${admin.username}`);
}

main()
  .catch((err) => {
    const noSchema = ['42P01', '42703'].includes(err.original?.code);
    console.error('Алдаа:', noSchema ? 'хүснэгтийн бүтэц бэлэн биш байна. Эхлээд npm run migrate ажиллуулна уу.' : err.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
