const { sequelize } = require('./models');
const { MEMBER_NO_COUNTER } = require('./config/constants');

// Хүснэгтийн бүтцийг шинэчилнэ. Өгөгдөл устгахгүй. force зөвхөн тестэд (бүх хүснэгтийг дахин үүсгэнэ).
async function migrate({ force = false } = {}) {
  await sequelize.sync(force ? { force: true } : { alter: true });
  // Давхардлын хамгаалалт DB түвшинд: татгалзсанаас бусад бүртгэлд
  //  - нэг гишүүн нэг арга хэмжээнд нэг л удаа
  //  - нэг арга хэмжээнд багийн нэр давхцахгүй (том жижиг үсэг ялгахгүй)
  await sequelize.query(`CREATE UNIQUE INDEX IF NOT EXISTS registrations_member_activity_active_uq
    ON registrations (member_id, activity_id) WHERE status <> 'rejected'`);
  await sequelize.query(`CREATE UNIQUE INDEX IF NOT EXISTS registrations_team_name_active_uq
    ON registrations (activity_id, lower(btrim(team_name))) WHERE status <> 'rejected' AND team_name <> ''`);
  // Гишүүний дугаарын тоолуур. Хэзээ ч буурахгүй.
  await sequelize.query(`INSERT INTO counters (name, value, created_at, updated_at)
    VALUES (:name, 0, now(), now()) ON CONFLICT (name) DO NOTHING`, { replacements: { name: MEMBER_NO_COUNTER } });
  await sequelize.query(`UPDATE counters SET value = GREATEST(value, (SELECT COALESCE(MAX(member_no), 0) FROM members))
    WHERE name = :name`, { replacements: { name: MEMBER_NO_COUNTER } });
}

module.exports = migrate;

if (require.main === module) {
  migrate()
    .then(() => console.log(`Хүснэгтийн бүтэц шинэчлэгдлээ: ${sequelize.config.database}`))
    .catch((err) => {
      console.error('Migrate алдаа:', err);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}
