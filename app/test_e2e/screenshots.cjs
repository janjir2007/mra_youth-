// Screenshots of every screen of the web build at 360x800 and 412x915, saved to app/screenshots/ (not in git).
// Run through the runner, which starts the E2E backend: `node test_e2e/run.cjs shots`.
// Needs `flutter build web --dart-define=API_URL=http://localhost:4202` first, and Playwright
// (reused from ../admin/node_modules; run `npx playwright install chromium` there once).
const fs = require("fs");
const path = require("path");

const { chromium } = require(require.resolve("playwright", { paths: [path.join(__dirname, "..", "..", "admin")] }));
const API = process.env.E2E_API || "http://localhost:4202";
const WEB = "http://localhost:3280";
const OUT = path.join(__dirname, "..", "screenshots");
const SIZES = [
  [360, 800],
  [412, 915],
];

async function call(method, url, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(API + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (res.status >= 300) throw new Error(`${method} ${url} → ${res.status} ${JSON.stringify(data)}`);
  return data;
}

let adminTok;
const admin = async () =>
  (adminTok ||= (await call("POST", "/api/admin/login", { body: { username: "e2e-admin", password: process.env.E2E_ADMIN_PASSWORD } })).token);
let seq = 0;
const phone = () => `9${String(Date.now()).slice(-4)}${String(seq++).padStart(3, "0")}`;

function addDays(days) {
  // Ulaanbaatar date (UTC+8), as the backend counts days
  const d = new Date(Date.now() + 8 * 3600e3 + days * 86400e3);
  return d.toISOString().slice(0, 10);
}

async function member(name, { tier, approve = true } = {}) {
  const p = phone();
  const res = await call("POST", "/api/app/auth/signup", { body: { name, phone: p, role: "Замын инженер", company: "Инфра Зам ХХК", city: "Улаанбаатар", pin: "246810" } });
  if (approve) await call("POST", `/api/admin/members/${res.member.id}/approve`, { token: await admin() });
  if (tier) await call("PUT", `/api/admin/members/${res.member.id}/tier`, { token: await admin(), body: { tier } });
  return { ...res, phone: p, pin: "246810" };
}

// Static server for build/web
function serveWeb() {
  const root = path.join(__dirname, "..", "build", "web");
  if (!fs.existsSync(path.join(root, "index.html"))) throw new Error("build/web is missing: run flutter build web --dart-define=API_URL=http://localhost:4202");
  return new Promise((resolve) => {
    const server = require("http").createServer((req, res) => {
      let file = path.normalize(path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
      const ext = path.extname(file);
      const type = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".wasm": "application/wasm" }[ext];
      res.writeHead(200, type ? { "Content-Type": type } : {});
      fs.createReadStream(file).pipe(res);
    });
    server.listen(3280, () => resolve(server));
  });
}

class Shots {
  constructor(page, prefix) {
    this.page = page;
    this.prefix = prefix;
  }
  async settle(ms = 900) {
    await this.page.waitForTimeout(ms);
  }
  async shot(name) {
    await this.settle();
    await this.page.screenshot({ path: path.join(OUT, `${this.prefix}-${name}.png`) });
  }
  // Long pages: one more shot further down
  async scroll(dy = 600) {
    const { width, height } = this.page.viewportSize();
    await this.page.mouse.move(width / 2, height / 2);
    await this.page.mouse.wheel(0, dy);
    await this.settle(600);
  }
  async top() {
    await this.scroll(-20000);
  }
  button(name) {
    return this.page.getByRole("button", { name }).first();
  }
  async tap(name) {
    await this.button(name).click();
    await this.settle(700);
  }
  // The submit button (the switch above the form has the same name)
  async submitLogin() {
    await this.page.getByRole("button", { name: /^Нэвтрэх$/ }).last().click();
    await this.settle(900);
  }
  async tab(name) {
    await this.page.getByRole("group", { name: "Үндсэн цэс" }).getByRole("button", { name, exact: true }).click();
    await this.settle(700);
  }
  async back() {
    await this.page.goBack().catch(() => {});
    await this.settle(700);
  }
  async type(label, text) {
    const input = this.page.locator(`input[aria-label^="${label}"], textarea[aria-label^="${label}"]`).first();
    await input.click();
    // Flutter moves focus to its own editing <input>: wait for it, then type
    await this.page.waitForTimeout(400);
    await this.page.keyboard.press("Control+A");
    await this.page.keyboard.type(text, { delay: 20 });
    await this.page.waitForTimeout(200);
  }
  async scrollTo(name) {
    for (let i = 0; i < 12; i++) {
      if (await this.button(name).isVisible().catch(() => false)) return;
      await this.scroll(350);
    }
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serveWeb();

  // Data for the logged-in screens
  const gold = await member("Б. Тэмүүлэн", { tier: "gold" });
  const basic = await member("Д. Наран", { tier: "basic" });
  const events = (await call("GET", "/api/app/activities?kind=event&when=upcoming")).items;
  const mlbb = events.find((a) => a.teamSize);
  const workshops = (await call("GET", "/api/app/activities?kind=workshop&when=upcoming")).items;
  const players = Array.from({ length: mlbb.teamSize }, (_, i) => ({ name: i === 0 ? "Б. Тэмүүлэн" : `Тоглогч ${i + 1}`, gameId: `${4100 + i}` }));
  const teamReg = await call("POST", "/api/app/registrations", { token: gold.token, body: { activityId: mlbb.id, teamName: "Замчид", players } });
  await call("POST", `/api/admin/registrations/${teamReg.id}/approve`, { token: await admin() });
  const rejected = await call("POST", "/api/app/registrations", { token: gold.token, body: { activityId: workshops[0].id } });
  await call("POST", `/api/admin/registrations/${rejected.id}/reject`, { token: await admin(), body: { adminNote: "Суудал багшийн багт зориулагдсан. Дараагийн удаа хүсэлтээ эрт илгээгээрэй." } });
  await call("POST", "/api/app/registrations", { token: gold.token, body: { activityId: workshops[1].id } });
  const trio = await call("POST", "/api/admin/activities", {
    token: await admin(),
    body: { kind: "event", title: "3x3 Road Quiz", category: "Квиз", date: addDays(25), time: "18:00", place: "МЗЗХ", capacity: 30, teamSize: 3, description: "3 хүний багаар замын салбарын мэдлэгээ сорино." },
  });
  void basic;

  const browser = await chromium.launch();
  for (const [w, h] of SIZES) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: "mn-MN", timezoneId: "America/New_York" });
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log("page error:", e.message));
    const s = new Shots(page, `${w}x${h}`);
    await page.goto(WEB);
    await page.waitForSelector("flt-semantics-placeholder", { state: "attached", timeout: 60000 });
    await page.evaluate(() => document.querySelector("flt-semantics-placeholder").click());
    await s.settle(2000);

    // Guest
    await s.shot("01-home");
    await s.scroll(700);
    await s.shot("01-home-2");
    await s.scroll(700);
    await s.shot("01-home-3");
    await s.top();
    await s.tap(/МЗЗХ-ийн түүх/);
    await s.shot("02-history");
    await s.tap(/Нүүр рүү буцах/);
    await s.tap(/МЗЗХ гишүүд/);
    await s.shot("03-members-guest");
    await s.tap(/^‹ Буцах/);
    await s.tap(/^Хөнгөлөлт/);
    await s.shot("04-discount-guest");
    await s.scroll(600);
    await s.shot("04-discount-guest-2");
    await s.tap(/^‹ Буцах/);
    await s.tap(/Оюутны булан/);
    await s.shot("05-students");
    await s.tap(/Нүүр рүү буцах/);
    await s.tab("Сургалт");
    await s.shot("06-training");
    await s.tap(/IndorCAD/);
    await s.shot("07-course-detail");
    await s.scroll(700);
    await s.shot("07-course-detail-2");
    await s.scroll(700);
    await s.shot("07-course-detail-3");
    await s.tab("Сургалт");
    await s.tab("Сургалт");
    await s.tab("Арга хэмжээ");
    await s.shot("08-events-upcoming");
    await s.tap(/^Өнгөрсөн/);
    await s.shot("08-events-past");
    await s.tap(/^Удахгүй/);
    await s.tap(/MOBILE LEGENDS/);
    await s.shot("09-event-team-guest");
    await s.scroll(800);
    await s.shot("09-event-team-guest-2");
    await s.tab("Арга хэмжээ");
    await s.tab("Арга хэмжээ");
    await s.tab("Практик");
    await s.shot("10-workshops");
    await s.tap(/^Карьер/);
    await s.shot("10-workshops-filter");
    await s.tap(/CV \+ Interview Clinic/);
    await s.shot("11-workshop-detail");
    await s.scroll(800);
    await s.shot("11-workshop-detail-2");
    await s.tab("Практик");
    await s.tab("Практик");

    // Login and signup
    await s.tab("Миний");
    await s.shot("12-login");
    await s.type("Утасны дугаар", "99");
    await s.submitLogin();
    await s.shot("12-login-error");
    await s.tap(/PIN мартсан уу/);
    await s.shot("12-forgot-pin");
    await s.tap(/Ойлголоо/);
    await page.getByRole("button", { name: /^Бүртгүүлэх/ }).first().click();
    await s.settle();
    await s.shot("13-signup-1");
    await s.tap(/Үргэлжлүүлэх/);
    await s.shot("13-signup-1-error");
    await s.type("Овог, нэр", "Г. Сараа");
    await s.type("Утасны дугаар", phone());
    await s.tap(/Үргэлжлүүлэх/);
    await s.shot("13-signup-2");
    await s.tap(/^Оюутан$/);
    await s.type("Хот / аймаг", "Дархан");
    await s.tap(/Үргэлжлүүлэх/);
    await s.shot("13-signup-3");
    await s.type("6 оронтой PIN", "135790");
    await s.type("PIN код давтах", "135790");
    await s.tap(/Бүртгэл үүсгэх/);
    await s.shot("13-signup-3-error");
    await page.getByRole("checkbox").first().click();
    await s.tap(/Бүртгэл үүсгэх/);
    await s.settle(1200);
    await s.shot("14-signup-success");
    await s.tap(/Миний профайл руу орох/);
    await s.shot("15-profile-pending");
    await s.tab("Арга хэмжээ");
    await s.tap(/MOBILE LEGENDS/);
    await s.scroll(800);
    await s.shot("16-event-pending-member");
    await s.tab("Арга хэмжээ");
    await s.tab("Миний");
    await s.tap(/^Гарах/);

    // Approved GOLD member
    await s.type("Утасны дугаар", gold.phone);
    await s.type("6 оронтой PIN", gold.pin);
    await s.submitLogin();
    await s.settle(1200);
    await s.shot("17-profile-gold");
    await s.scroll(700);
    await s.shot("17-profile-gold-2");
    await s.tap(/Миний бүртгэлүүд/);
    await s.shot("18-my-registrations");
    await s.scroll(600);
    await s.shot("18-my-registrations-2");
    await s.tap(/Миний рүү буцах/);
    await s.scrollTo(/Гишүүний картуудыг үзэх/);
    await s.tap(/Гишүүний картуудыг үзэх/);
    await s.shot("19-tiers");
    await s.tap(/Миний рүү буцах/);
    await s.scrollTo(/Мэдээлэл засах/);
    await s.tap(/Мэдээлэл засах/);
    await s.shot("20-edit-profile");
    await s.tap(/Миний рүү буцах/);
    await s.scrollTo(/PIN солих/);
    await s.tap(/PIN солих/);
    await s.shot("21-change-pin");
    await s.tap(/Миний рүү буцах/);
    await s.scrollTo(/Бүртгэл устгах/);
    await s.tap(/Бүртгэл устгах/);
    await s.shot("22-delete-account");
    await s.tap(/Миний рүү буцах/);
    await s.scrollTo(/МЗЗХ гишүүд/);
    await s.tap(/МЗЗХ гишүүд/);
    await s.shot("23-members-approved");
    await s.tap(/^GOLD$/);
    await s.shot("23-members-gold");
    await s.tap(/^‹ Буцах/);
    await s.scrollTo(/Миний хөнгөлөлт/);
    await s.tap(/Миний хөнгөлөлт/);
    await s.shot("24-discount-gold");
    await s.tap(/Картаа үзүүлэх/);
    await s.shot("25-partner-card");
    await s.tab("Арга хэмжээ");
    await s.tap(/MOBILE LEGENDS/);
    await s.scroll(800);
    await s.shot("26-event-team-approved");
    await s.scroll(600);
    await s.shot("26-event-team-approved-2");
    await s.tab("Арга хэмжээ");
    await s.tab("Арга хэмжээ");
    await s.tap(/3x3 Road Quiz/);
    await s.scrollTo(/Багаа бүртгүүлэх/);
    await s.tap(/Багаа бүртгүүлэх/);
    await s.shot("27-team-form");
    await s.scroll(600);
    await s.shot("27-team-form-2");
    await s.tab("Арга хэмжээ");
    await s.tab("Арга хэмжээ");
    await s.tab("Практик");
    await s.tap(/^Бүгд$/);
    await s.tap(new RegExp(workshops[0].title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    await s.scroll(800);
    await s.shot("28-workshop-rejected");
    await s.tab("Практик");
    await s.tab("Практик");
    await s.tab("Нүүр");
    await s.shot("29-home-member");
    await context.close();
    console.log(`Saved ${w}x${h}`);
  }
  await browser.close();
  server.close();
  void trio;
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
