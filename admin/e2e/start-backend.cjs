// Starts the real backend for E2E tests on its own database, port and upload folder.
// Never touches mra_youth: it refuses any database other than mra_youth_e2e.
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const DB = "mra_youth_e2e";
process.env.DB_NAME = DB;
process.env.PORT = "4201";
process.env.CORS_ORIGIN = "http://localhost:3261";
process.env.TRUST_PROXY = "0";
process.env.NODE_ENV = "test";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), "road-youth-e2e-uploads");
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");

const backend = path.join(__dirname, "..", "..", "backend", "src");
const createDatabase = require(path.join(backend, "createDb"));
const db = require(path.join(backend, "models"));
const migrate = require(path.join(backend, "migrate"));
const { today, addDays } = require(path.join(backend, "services", "dates"));
const bcrypt = require(require.resolve("bcryptjs", { paths: [backend] }));

async function seed() {
  const need = (name) => {
    const v = process.env[name];
    if (!v) throw new Error(`${name} is not set (playwright.config.ts sets it)`);
    return v;
  };
  for (const [username, name, role, password] of [
    ["e2e-super", "Тест Супер", "superadmin", need("E2E_ADMIN_PASSWORD")],
    ["e2e-staff", "Тест Ажилтан", "staff", need("E2E_STAFF_PASSWORD")],
  ]) {
    const a = db.Admin.build({ username, name, role });
    await a.setPassword(password);
    await a.save();
  }
  // Enough rows for more than one page (the API returns 20 per page)
  const pinHash = await bcrypt.hash("123456", 10);
  await db.Member.bulkCreate(
    Array.from({ length: 25 }, (_, i) => ({
      name: `Хуудас Гишүүн ${String(i + 1).padStart(2, "0")}`,
      phone: String(70000000 + i),
      pinHash,
      role: "Инженер",
      city: "Улаанбаатар",
      status: "pending",
    })),
  );
  const day = today();
  await db.Activity.bulkCreate(
    Array.from({ length: 22 }, (_, i) => ({
      kind: "meeting",
      title: `Хуудас уулзалт ${String(i + 1).padStart(2, "0")}`,
      host: "Т. Инженер",
      date: addDays(day, 30 + i),
      time: "19:00",
      place: "МЗЗХ",
      capacity: 10,
      published: true,
    })),
  );
}

(async () => {
  if (db.sequelize.config.database !== DB) throw new Error(`E2E backend only runs on ${DB}`);
  fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
  await createDatabase(DB);
  await migrate({ force: true });
  await seed();
  require(path.join(backend, "index.js"));
})().catch((err) => {
  console.error("E2E backend failed to start:", err.message);
  process.exit(1);
});
