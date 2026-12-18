// App Store / Play Store-д өгөх демо нэвтрэлт (утас + PIN). Зөвхөн энэ нэг гишүүн. Production-д ажиллана.
// Хэрэглээ: npm run seed-store-demo
require('./config/env');
const { sequelize, Member } = require('./models');
const { MEMBER_NO_COUNTER } = require('./config/constants');
const data = require('./seedData');

const phone = (process.env.STORE_DEMO_PHONE || data.storeDemo.phone).trim();
const pin = (process.env.STORE_DEMO_PIN || data.storeDemo.pin).trim();

function assertDemoCreds() {
  if (!/^\d{8}$/.test(phone)) throw new Error('STORE_DEMO_PHONE 8 оронтой тоо байх ёстой.');
  if (!/^\d{6}$/.test(pin)) throw new Error('STORE_DEMO_PIN 6 оронтой PIN байх ёстой.');
}

async function main() {
  assertDemoCreds();
  const { pin: _pin, ...defaults } = data.storeDemo;
  const memberNo = defaults.memberNo;

  const existing = await Member.findOne({ where: { phone } });
  if (existing) {
    console.log(`Демо гишүүн аль хэдийн байна (утас ${phone}). Одоогийн бүртгэлийг өөрчлөхгүй.`);
    console.log('App Review: утас =', phone, ', PIN = .env STORE_DEMO_PIN (анх үүсгэсэн үеийн PIN).');
    return;
  }

  if (memberNo != null) {
    const noTaken = await Member.findOne({ where: { memberNo } });
    if (noTaken) throw new Error(`Гишүүний №${memberNo} аль хэдийн олгогдсон. STORE_DEMO_MEMBER_NO эсвэл өгөгдлийг өөрчилнө үү.`);
  }

  const member = Member.build({ ...defaults, phone });
  await member.setPin(pin);
  await member.save();

  if (memberNo != null) {
    await sequelize.query(
      `UPDATE counters SET value = GREATEST(value, :no) WHERE name = :name`,
      { replacements: { no: memberNo, name: MEMBER_NO_COUNTER } },
    );
  }

  console.log('Демо гишүүн үүслээ (App Store / Play Store).');
  console.log('Нэвтрэх — Утас:', phone, '| PIN:', pin);
  console.log('(Production дээр PIN-г .env STORE_DEMO_PIN-аар тохируулж болно.)');
}

main()
  .catch((err) => {
    const noSchema = ['42P01', '42703'].includes(err.original?.code);
    console.error('Алдаа:', noSchema ? 'хүснэгтийн бүтэц бэлэн биш байна. Эхлээд npm run migrate ажиллуулна уу.' : err.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());