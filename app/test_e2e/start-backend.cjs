// Starts the real backend for the app's E2E tests and screenshots:
// port 4202, database mra_youth_app_e2e, its own upload folder.
// It refuses any other database, so it can never touch mra_youth.
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const DB = "mra_youth_app_e2e";
process.env.DB_NAME = DB;
process.env.PORT = "4202";
// The web build used for screenshots runs on 3280
process.env.CORS_ORIGIN = "http://localhost:3280";
process.env.TRUST_PROXY = "0";
process.env.NODE_ENV = "test";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), "road-youth-app-e2e-uploads");
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");

const backend = path.join(__dirname, "..", "..", "backend", "src");
const createDatabase = require(path.join(backend, "createDb"));
const db = require(path.join(backend, "models"));
const migrate = require(path.join(backend, "migrate"));
const data = require(path.join(backend, "seedData"));
const { today, addDays } = require(path.join(backend, "services", "dates"));

async function seed() {
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!password) throw new Error("E2E_ADMIN_PASSWORD is not set (test_e2e/run.cjs sets it)");
  const admin = db.Admin.build({ username: "e2e-admin", name: "Тест админ", role: "superadmin" });
  await admin.setPassword(password);
  await admin.save();

  // The prototype's demo content, so screenshots show real cards and banners
  const day = today();
  for (const { offset, deadlineOffset, ...a } of data.activities) {
    await db.Activity.create({
      ...a,
      date: addDays(day, offset),
      deadline: deadlineOffset === undefined ? null : addDays(day, deadlineOffset),
      published: true,
    });
  }
  for (const p of data.partners) await db.Partner.create({ ...p, published: true });
  for (const h of data.history) await db.History.create(h);
  // More than one API page (20) of upcoming workshops, to prove the app loads every page
  await db.Activity.bulkCreate(
    Array.from({ length: 22 }, (_, i) => ({
      kind: "workshop",
      title: `Хуудас практик ${String(i + 1).padStart(2, "0")}`,
      category: "Хуудаслалт",
      host: "Т. Инженер",
      date: addDays(day, 40 + i),
      time: "19:00",
      place: "МЗЗХ",
      capacity: 10,
      published: true,
    })),
  );
}

(async () => {
  if (db.sequelize.config.database !== DB) throw new Error(`The app E2E backend only runs on ${DB}`);
  fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
  await createDatabase(DB);
  await migrate({ force: true });
  await seed();
  require(path.join(backend, "index.js"));
})().catch((err) => {
  console.error("E2E backend failed to start:", err.message);
  process.exit(1);
});
