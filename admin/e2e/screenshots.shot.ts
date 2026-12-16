// Not a test: `npm run screenshots` saves every page (desktop and phone) and the HTML prototype
// into admin/screenshots/ (ignored by git) for a side-by-side look.
import { test, type Page } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { adminToken, call, futureDate, loginAs, signup } from "./helpers";

const OUT = path.join(__dirname, "..", "screenshots");
const REF = pathToFileURL(path.join(__dirname, "..", "..", "reference", "ROAD_YOUTH_Admin.html")).href;
const SIZES = { desktop: { width: 1366, height: 900 }, phone: { width: 390, height: 844 } };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sample = require("../../backend/src/seedData.js");

test.describe.configure({ mode: "serial" });

test("prepare sample data from the prototype", async () => {
  const token = await adminToken();
  let day = 0;
  for (const { offset, deadlineOffset, code, ...a } of sample.activities) {
    void code;
    day += 1;
    await call("POST", "/api/admin/activities", {
      token,
      body: { ...a, date: futureDate(offset > 0 ? offset : 3 + day), deadline: deadlineOffset > 0 ? futureDate(deadlineOffset) : null },
    });
  }
  for (const p of sample.partners) await call("POST", "/api/admin/partners", { token, body: p });
  for (const h of sample.history) await call("POST", "/api/admin/history", { token, body: h });
  const list = (await call<{ items: { id: number; title: string; teamSize: number | null }[] }>("GET", "/api/admin/activities?limit=50", { token })).body.items;
  const ml = list.find((a) => a.teamSize)!;
  const workshop = list.find((a) => a.title === "Road Design Sprint")!;
  for (const name of ["Д. Наран", "Б. Сувд", "Г. Тэмүүжин"]) {
    const { memberToken } = await signup(name, { approve: name !== "Д. Наран" });
    if (name === "Б. Сувд") {
      const players = ["Б. Сувд", "Т. Анар", "Э. Билгүүн", "О. Мөнх", "С. Хулан"].map((n, i) => ({ name: n, gameId: `55${i}0123` }));
      await call("POST", "/api/app/registrations", { token: memberToken, body: { activityId: ml.id, teamName: "Замчин Wolves", players } });
    }
    if (name === "Г. Тэмүүжин") await call("POST", "/api/app/registrations", { token: memberToken, body: { activityId: workshop.id } });
  }
});

const PAGES: [string, string][] = [
  ["dashboard", "/dashboard"],
  ["workshops", "/workshops"],
  ["events", "/events"],
  ["courses", "/courses"],
  ["meetings", "/meetings"],
  ["members", "/members"],
  ["registrations", "/registrations"],
  ["partners", "/partners"],
  ["history", "/history"],
  ["admins", "/admins"],
];
const REF_SECTIONS = ["dashboard", "workshops", "events", "courses", "meetings", "users", "registrations", "partners", "history"];

async function shot(page: Page, name: string) {
  await page.waitForLoadState("networkidle");
  await page.locator(".spinner").first().waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`admin pages · ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await shot(page, `app/${size}-00-login`);
    await loginAs(page);
    for (const [i, [name, url]] of PAGES.entries()) {
      await page.goto(url);
      await shot(page, `app/${size}-${String(i + 1).padStart(2, "0")}-${name}`);
    }
    await page.goto("/events");
    await page.getByRole("button", { name: "Засах" }).first().click();
    await shot(page, `app/${size}-20-event-form`);
    await page.keyboard.press("Escape");
    await page.goto("/courses");
    await page.getByRole("button", { name: "Засах" }).first().click();
    await shot(page, `app/${size}-21-course-form`);
    await page.keyboard.press("Escape");
    await page.goto("/registrations");
    await page.locator("tbody tr", { hasText: "Замчин Wolves" }).getByRole("button", { name: "Дэлгэрэнгүй" }).click();
    await shot(page, `app/${size}-22-registration-detail`);
  });

  test(`prototype · ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(REF);
    for (const [i, section] of REF_SECTIONS.entries()) {
      await page.locator(`[data-section="${section}"]`).first().click();
      await page.screenshot({ path: path.join(OUT, `ref/${size}-${String(i + 1).padStart(2, "0")}-${section}.png`), fullPage: true });
    }
    await page.locator('[data-section="events"]').first().click();
    await page.locator("[data-edit]").first().click();
    await page.screenshot({ path: path.join(OUT, `ref/${size}-20-event-form.png`), fullPage: true });
  });
}
