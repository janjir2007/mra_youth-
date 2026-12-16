import { expect, test } from "@playwright/test";
import { adminToken, call, loginAs, makeActivity, signup, uid } from "./helpers";

type Reg = { id: number; status: string; adminNote: string };
const getReg = async (id: number) => (await call<Reg>("GET", `/api/admin/registrations/${id}`, { token: await adminToken() })).body;

async function setup(teamSize?: number) {
  const a = await makeActivity(teamSize ? { kind: "event", title: `Тэмцээн ${uid()}`, teamSize, capacity: 20 } : { title: `Workshop ${uid()}` });
  const { member, memberToken } = await signup(`Бүртгүүлэгч ${uid()}`, { approve: true });
  const body = teamSize
    ? { activityId: a.id, teamName: `Баг ${uid()}`, players: Array.from({ length: teamSize }, (_, i) => ({ name: `Тоглогч ${i + 1}`, gameId: `ID-${i + 1}` })) }
    : { activityId: a.id };
  const reg = await call<Reg & { teamName: string }>("POST", "/api/app/registrations", { token: memberToken, body });
  expect(reg.status).toBe(201);
  return { a, member, reg: reg.body };
}

test("approve and reject (with a note) a registration", async ({ page }) => {
  const one = await setup();
  const two = await setup();
  await loginAs(page, undefined, "/registrations?status=pending");
  const r1 = page.getByTestId(`registration-${one.reg.id}`);
  await r1.getByRole("button", { name: "Батлах", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Бүртгэл батлагдлаа.");
  expect((await getReg(one.reg.id)).status).toBe("approved");
  // It leaves the "pending" filter
  await expect(r1).toHaveCount(0);

  const r2 = page.getByTestId(`registration-${two.reg.id}`);
  await r2.getByRole("button", { name: "Татгалзах", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Бүртгэлээс татгалзах" });
  await dialog.getByLabel("Тайлбар (заавал биш, гишүүнд харагдана)").fill("Суудал дүүрсэн");
  await dialog.getByRole("button", { name: "Татгалзах" }).click();
  await expect(dialog).toBeHidden();
  expect(await getReg(two.reg.id)).toMatchObject({ status: "rejected", adminNote: "Суудал дүүрсэн" });
});

test("detail view shows the team and players", async ({ page }) => {
  const { reg, a } = await setup(3);
  await loginAs(page, undefined, `/registrations?activityId=${a.id}`);
  const row = page.getByTestId(`registration-${reg.id}`);
  await expect(row).toContainText(reg.teamName);
  await expect(row).toContainText("3 тоглогч");
  await row.getByRole("button", { name: "Дэлгэрэнгүй" }).click();
  const dialog = page.getByRole("dialog", { name: "Бүртгэлийн дэлгэрэнгүй" });
  await expect(dialog).toContainText(reg.teamName);
  await expect(dialog.locator("tbody tr")).toHaveCount(3);
  await expect(dialog).toContainText("Ахлагч");
  await expect(dialog).toContainText("ID-3");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("filters by kind, activity and status stay in the URL", async ({ page }) => {
  const team = await setup(2);
  const solo = await setup();
  await loginAs(page, undefined, "/registrations");
  await page.getByLabel("Төрөл").selectOption("event");
  await expect(page).toHaveURL(/kind=event/);
  await expect(page.getByTestId(`registration-${team.reg.id}`)).toBeVisible();
  await expect(page.getByTestId(`registration-${solo.reg.id}`)).toHaveCount(0);

  await page.getByLabel("Арга хэмжээ").selectOption(String(team.a.id));
  await expect(page).toHaveURL(new RegExp(`activityId=${team.a.id}`));
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByLabel("Төлөв").selectOption("approved");
  await expect(page.getByText("Хайлтад тохирох бүртгэл олдсонгүй.")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Төрөл")).toHaveValue("event");
  await expect(page.getByLabel("Арга хэмжээ")).toHaveValue(String(team.a.id));
  await expect(page.getByLabel("Төлөв")).toHaveValue("approved");
});

test("CSV export includes team and players; delete asks first", async ({ page }) => {
  const { reg, a } = await setup(2);
  await loginAs(page, undefined, `/registrations?activityId=${a.id}`);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV татах" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^burtgel-\d{4}-\d{2}-\d{2}\.csv$/);
  const text = Buffer.concat(await (await download.createReadStream()).toArray()).toString("utf8");
  expect(text).toContain(reg.teamName);
  expect(text).toContain("Тоглогч 1 (ID-1); Тоглогч 2 (ID-2)");

  await page.getByTestId(`registration-${reg.id}`).getByRole("button", { name: "Бүртгэл устгах" }).click();
  const dialog = page.getByRole("dialog", { name: "Бүртгэл устгах уу?" });
  await dialog.getByRole("button", { name: "Устгах" }).click();
  await expect(page.getByText("Хайлтад тохирох бүртгэл олдсонгүй.")).toBeVisible();
});

test("re-approving a rejected registration shows the API's refusal", async ({ page }) => {
  const a = await makeActivity({ title: `Нэг суудал ${uid()}`, capacity: 1 });
  const first = await signup(`Эхний ${uid()}`, { approve: true });
  const second = await signup(`Хоёр дахь ${uid()}`, { approve: true });
  const r1 = await call<Reg>("POST", "/api/app/registrations", { token: first.memberToken, body: { activityId: a.id } });
  await call("POST", `/api/admin/registrations/${r1.body.id}/reject`, { token: await adminToken() });
  await call("POST", "/api/app/registrations", { token: second.memberToken, body: { activityId: a.id } });
  await loginAs(page, undefined, `/registrations?activityId=${a.id}`);
  await page.getByTestId(`registration-${r1.body.id}`).getByRole("button", { name: "Батлах", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Суудал хүрэлцэхгүй");
  expect((await getReg(r1.body.id)).status).toBe("rejected");
});
