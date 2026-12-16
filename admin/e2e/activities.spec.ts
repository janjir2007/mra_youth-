import { expect, test, type Page } from "@playwright/test";
import { adminToken, call, fixture, futureDate, loginAs, makeActivity, signup, uid, type ActivityRow } from "./helpers";

const getActivity = async (id: number) => (await call<ActivityRow>("GET", `/api/admin/activities/${id}`, { token: await adminToken() })).body;
async function findByTitle(title: string) {
  const res = await call<{ items: ActivityRow[] }>("GET", `/api/admin/activities?q=${encodeURIComponent(title)}`, { token: await adminToken() });
  return res.body.items.find((a) => a.title === title);
}
const rowOf = (page: Page, title: string) => page.locator("tbody tr", { hasText: title });

test("create, edit, hide, publish and delete a workshop", async ({ page }) => {
  const title = `Road Sprint ${uid()}`;
  await loginAs(page, undefined, "/workshops");
  await page.getByRole("button", { name: "Шинэ Workshop" }).click();
  const dialog = page.getByRole("dialog", { name: "Шинэ · Workshop Lab" });
  // Workshops have no image, deadline or team fields (as in the HTML)
  await expect(dialog.getByText("Зураг", { exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel("Бүртгэл хаагдах өдөр")).toHaveCount(0);
  await dialog.getByLabel("Workshop-ийн нэр").fill(title);
  await dialog.getByLabel("Ангилал").fill("Зураг төсөл");
  await dialog.getByLabel("Инженер / багш").fill("Б. Энхтөр");
  await dialog.getByLabel("Өдөр").fill(futureDate(9));
  await dialog.getByLabel("Цаг").fill("18:30");
  await dialog.getByLabel("Суудлын тоо").fill("0");
  await dialog.getByLabel("Хөтөлбөр (мөр мөрөөр)").fill("Кейс\nБаг\nХамгаалалт");
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Суудлын тоо");
  await dialog.getByLabel("Суудлын тоо").fill("16");
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog).toBeHidden();

  const row = rowOf(page, title);
  await expect(row).toContainText("0 / 16");
  await expect(row.getByText("Нээлттэй")).toBeVisible();
  await expect(row.getByText("Нийтлэгдсэн")).toBeVisible();
  const created = (await findByTitle(title))!;
  expect(created).toMatchObject({ kind: "workshop", host: "Б. Энхтөр", time: "18:30", topics: ["Кейс", "Баг", "Хамгаалалт"] });

  await row.getByRole("button", { name: "Засах" }).click();
  const edit = page.getByRole("dialog", { name: "Засах · Workshop Lab" });
  await expect(edit.getByLabel("Workshop-ийн нэр")).toHaveValue(title);
  await edit.getByLabel("Суудлын тоо").fill("20");
  await edit.getByRole("button", { name: "Хадгалах" }).click();
  await expect(edit).toBeHidden();
  await expect(row).toContainText("0 / 20");

  await row.getByRole("button", { name: "Нуух" }).click();
  await expect(row.getByText("Ноорог")).toBeVisible();
  expect((await getActivity(created.id)).published).toBe(false);
  await row.getByRole("button", { name: "Нийтлэх" }).click();
  await expect(row.getByText("Нийтлэгдсэн")).toBeVisible();

  await row.getByRole("button", { name: "Устгах" }).click();
  await page.getByRole("dialog", { name: "Устгах уу?" }).getByRole("button", { name: "Устгах" }).click();
  await expect(row).toHaveCount(0);
  expect(await findByTitle(title)).toBeUndefined();
});

test("an activity with registrations cannot be deleted; the API message is shown", async ({ page }) => {
  const a = await makeActivity({ title: `Бүртгэлтэй ${uid()}` });
  const { memberToken } = await signup(`Оролцогч ${uid()}`, { approve: true });
  await call("POST", "/api/app/registrations", { token: memberToken, body: { activityId: a.id } });
  await loginAs(page, undefined, `/workshops?q=${encodeURIComponent(a.title)}`);
  await rowOf(page, a.title).getByRole("button", { name: "Устгах" }).click();
  const dialog = page.getByRole("dialog", { name: "Устгах уу?" });
  await dialog.getByRole("button", { name: "Устгах" }).click();
  await expect(dialog.getByRole("alert")).toContainText("нийтлэлээс хасаж нууна уу");
  await dialog.getByRole("button", { name: "Болих" }).click();
  // Link to that activity's registrations
  await rowOf(page, a.title).getByRole("link", { name: "Бүртгэл" }).click();
  await expect(page).toHaveURL(new RegExp(`/registrations\\?activityId=${a.id}$`));
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("team size: switch, explanation, lock once seats are taken", async ({ page }) => {
  const title = `ML Cup ${uid()}`;
  await loginAs(page, undefined, "/events");
  await page.getByRole("button", { name: "Шинэ Event" }).click();
  const dialog = page.getByRole("dialog", { name: "Шинэ · Event" });
  await dialog.getByLabel("Event-ийн нэр").fill(title);
  await dialog.getByLabel("Төрөл").fill("E-sport");
  await dialog.getByLabel("Огноо").fill(futureDate(14));
  await dialog.getByLabel("Бүртгэл хаагдах өдөр").fill(futureDate(12));
  await dialog.getByLabel("Суудал").fill("60");
  await dialog.getByRole("switch", { name: "Багаар бүртгүүлэх" }).check();
  await dialog.getByLabel("Багийн хэмжээ (ахлагчийг оруулаад)").fill("5");
  await expect(dialog).toContainText("Баг бүр 5 суудал эзэлнэ: 60 суудалд 12 баг багтана");
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog).toBeHidden();
  const a = (await findByTitle(title))!;
  expect(a.teamSize).toBe(5);
  await expect(rowOf(page, title)).toContainText("баг 5 хүн");

  const { memberToken } = await signup(`Ахлагч ${uid()}`, { approve: true });
  const players = Array.from({ length: 5 }, (_, i) => ({ name: `Тоглогч ${i + 1}`, gameId: `${100 + i}` }));
  expect((await call("POST", "/api/app/registrations", { token: memberToken, body: { activityId: a.id, teamName: "Замчид", players } })).status).toBe(201);

  await page.getByRole("button", { name: "Шинэчлэх" }).click();
  await expect(rowOf(page, title)).toContainText("5 / 60");
  await rowOf(page, title).getByRole("button", { name: "Засах" }).click();
  const edit = page.getByRole("dialog", { name: "Засах · Event" });
  await expect(edit.getByRole("switch", { name: "Багаар бүртгүүлэх" })).toBeDisabled();
  await expect(edit.getByLabel("Багийн хэмжээ (ахлагчийг оруулаад)")).toBeDisabled();
  await expect(edit).toContainText("Бүртгэл ирсэн тул багийн тохиргоог өөрчлөх боломжгүй.");
  // Other fields still save
  await edit.getByLabel("Байршил").fill("Шангри-Ла");
  await edit.getByRole("button", { name: "Хадгалах" }).click();
  await expect(edit).toBeHidden();
  expect((await getActivity(a.id)).teamSize).toBe(5);
});

test("the API's refusal is shown when team size changes after a rejected registration", async ({ page }) => {
  const a = await makeActivity({ kind: "event", title: `Баг ${uid()}`, teamSize: 2, capacity: 10 });
  const { memberToken } = await signup(`Баг ахлагч ${uid()}`, { approve: true });
  const reg = await call<{ id: number }>("POST", "/api/app/registrations", {
    token: memberToken,
    body: { activityId: a.id, teamName: "Хос", players: [{ name: "А" }, { name: "Б" }] },
  });
  // Rejected: no seats used, so the form does not lock, but the API still refuses
  await call("POST", `/api/admin/registrations/${reg.body.id}/reject`, { token: await adminToken() });
  await loginAs(page, undefined, `/events?q=${encodeURIComponent(a.title)}`);
  await rowOf(page, a.title).getByRole("button", { name: "Засах" }).click();
  const edit = page.getByRole("dialog", { name: "Засах · Event" });
  await edit.getByLabel("Багийн хэмжээ (ахлагчийг оруулаад)").fill("3");
  await edit.getByRole("button", { name: "Хадгалах" }).click();
  await expect(edit.getByRole("alert")).toContainText("багийн хэмжээг өөрчлөх боломжгүй");
  await expect(edit.getByLabel("Багийн хэмжээ (ахлагчийг оруулаад)")).toHaveValue("3");
});

test("image: upload with preview, preset, remove; failed upload keeps the new activity", async ({ page }) => {
  const title = `IndorCAD ${uid()}`;
  await loginAs(page, undefined, "/courses");
  await page.getByRole("button", { name: "Шинэ сургалт" }).click();
  // The title changes from "Шинэ" to "Засах" once the course is saved
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Сургалтын нэр").fill(title);
  await dialog.getByLabel("Огноо").fill(futureDate(20));
  await dialog.getByLabel("Суудал").fill("24");
  await dialog.getByLabel("Хоног").fill("2");

  // Wrong type is refused in the browser
  await dialog.locator('input[type="file"]').setInputFiles({ name: "notes.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
  await expect(dialog.getByText("Зөвхөн JPG, PNG, WEBP зураг оруулна.")).toBeVisible();
  // Looks like a PNG to the browser, but the server checks the bytes and refuses it
  await dialog.locator('input[type="file"]').setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not really a png") });
  await expect(dialog.locator(".image-preview img")).toHaveAttribute("src", /^blob:/);
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog.getByRole("alert")).toContainText("хадгалагдсан, гэхдээ зураг оруулж чадсангүй");
  const saved = (await findByTitle(title))!;
  expect(saved).toBeTruthy();
  // The form is now editing the saved course, not creating a second one
  await expect(page.getByRole("dialog", { name: "Засах · Сургалт" })).toBeVisible();

  await dialog.locator('input[type="file"]').setInputFiles(fixture("pixel.png"));
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog).toBeHidden();
  const withImage = await getActivity(saved.id);
  expect(withImage.image).toMatch(/^\/uploads\/.+\.png$/);
  const res = await fetch(`http://localhost:4201${withImage.image}`);
  expect(res.status).toBe(200);
  const all = await call<{ total: number }>("GET", `/api/admin/activities?q=${encodeURIComponent(title)}`, { token: await adminToken() });
  expect(all.body.total).toBe(1);

  await rowOf(page, title).getByRole("button", { name: "Засах" }).click();
  const edit = page.getByRole("dialog", { name: "Засах · Сургалт" });
  await expect(edit.locator(".image-preview img")).toHaveAttribute("src", /localhost:4201\/uploads\//);
  await edit.getByRole("button", { name: "tender" }).click();
  await expect(edit.getByRole("button", { name: "tender" })).toHaveAttribute("aria-pressed", "true");
  await expect(edit.getByRole("button", { name: "mlbb" })).toHaveCount(0);
  await edit.getByRole("button", { name: "Хадгалах" }).click();
  await expect(edit).toBeHidden();
  expect((await getActivity(saved.id)).image).toBe("tender");
  // The old upload was removed by the API
  expect((await fetch(`http://localhost:4201${withImage.image}`)).status).toBe(404);

  await rowOf(page, title).getByRole("button", { name: "Засах" }).click();
  await edit.getByRole("button", { name: "Зураг хасах" }).click();
  await expect(edit.getByText("Зураггүй")).toBeVisible();
  await edit.getByRole("button", { name: "Хадгалах" }).click();
  await expect(edit).toBeHidden();
  expect((await getActivity(saved.id)).image).toBe("");
});

test("modal keyboard: focus starts inside, Tab stays inside, Esc closes", async ({ page }) => {
  await loginAs(page, undefined, "/meetings");
  const opener = page.getByRole("button", { name: "Шинэ уулзалт" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Шинэ · Оюутны уулзалт" });
  await expect(dialog.getByLabel("Уулзалтын нэр")).toBeFocused();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Shift+Tab");
  expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("activity lists page through the API and filter by status", async ({ page }) => {
  await loginAs(page, undefined, "/meetings?q=Хуудас уулзалт");
  await expect(page.locator(".pager")).toContainText("1–20 / нийт 22");
  await page.getByRole("button", { name: "Дараах" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByLabel("Төлөв").selectOption("false");
  await expect(page).toHaveURL(/published=false/);
  await expect(page.getByText("Хайлтад тохирох зүйл олдсонгүй.")).toBeVisible();
});

test("dashboard quick action opens the create form", async ({ page }) => {
  await loginAs(page);
  await page.getByRole("link", { name: "Event нэмэх" }).click();
  await expect(page).toHaveURL(/\/events\?new=1/);
  await expect(page.getByRole("dialog", { name: "Шинэ · Event" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/events$/);
});
