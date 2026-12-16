// .env-ийн DB_NAME санг байхгүй бол үүсгэнэ (тест өөрөө mra_youth_test-ийг үүсгэдэг)
require('./config/env');
const { Client } = require('pg');

async function createDatabase(name) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Сангийн нэр буруу: ${name}`);
  const client = new Client({
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || '',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    database: 'postgres',
  });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (rowCount) return false;
    await client.query(`CREATE DATABASE "${name}"`);
    return true;
  } finally {
    await client.end();
  }
}

module.exports = createDatabase;

if (require.main === module) {
  const name = process.env.DB_NAME || 'mra_youth';
  createDatabase(name)
    .then((created) => console.log(created ? `Сан үүслээ: ${name}` : `Сан аль хэдийн байна: ${name}`))
    .catch((err) => {
      console.error('Алдаа:', err.message);
      process.exitCode = 1;
    });
}
