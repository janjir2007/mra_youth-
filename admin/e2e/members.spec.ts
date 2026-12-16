import { expect, test } from "@playwright/test";
import { adminToken, call, loginAs, makeActivity, signup, uid, type MemberRow } from "./helpers";

const row = (page: import("@playwright/test").Page, id: number) => page.getByTestId(`member-${id}`);

test("approve a member: the number appears", async ({ page }) => {
  const { member } = await signup(`Батлах ${uid()}`);
  await loginAs(page, undefined, `/members?q=${encodeURIComponent(member.name)}`);
  const r = row(page, member.id);
  await expect(r.getByText("Хүлээгдэж байна")).toBeVisible();
  await expect(r.locator(".member-no")).toHaveText("—");
  await r.getByRole("button", { name: "Батлах", exact: true }).click();
  await expect(r.getByText("Батлагдсан")).toBeVisible();
  const fresh = (await call<MemberRow>("GET", `/api/admin/members/${member.id}`, { token: await adminToken() })).body;
  expect(fresh.memberNo).toBeGreaterThan(0);
  await expect(r.locator(".member-no")).toHaveText(`№ ${fresh.memberNo}`);
  await expect(page.locator(".toast")).toContainText(`Гишүүний № ${fresh.memberNo}`);
});

test("change the card tier", async ({ page }) => {
  const { member } = await signup(`Карт ${uid()}`, { approve: true });
  await loginAs(page, undefined, `/members?q=${encodeURIComponent(member.name)}`);
  await row(page, member.id).getByLabel(/карт/).selectOption("gold");
  await expect(page.locator(".toast")).toContainText("GOLD");
  await expect.poll(async () => (await call<MemberRow>("GET", `/api/admin/members/${member.id}`, { token: await adminToken() })).body.tier).toBe("gold");
  await page.reload();
  await expect(row(page, member.id).getByLabel(/карт/)).toHaveValue("gold");
});

test("reset a PIN: the member logs in with the new one", async ({ page }) => {
  const { member, memberToken } = await signup(`PIN ${uid()}`, { approve: true });
  await loginAs(page, undefined, `/members?q=${encodeURIComponent(member.name)}`);
  await row(page, member.id).getByRole("button", { name: "PIN", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "PIN шинэчлэх" });
  await expect(dialog).toContainText("бүх төхөөрөмжөөс гарч");
  await dialog.getByLabel("Шинэ PIN (6 цифр)").fill("12");
  await dialog.getByRole("button", { name: "PIN шинэчлэх" }).click();
  await expect(dialog.getByRole("alert")).toContainText("6 цифр");
  await dialog.getByLabel("Шинэ PIN (6 цифр)").fill("246810");
  await dialog.getByRole("button", { name: "PIN шинэчлэх" }).click();
  await expect(dialog).toBeHidden();
  expect((await call("GET", "/api/app/me", { token: memberToken })).status).toBe(401);
  expect((await call("POST", "/api/app/auth/login", { body: { phone: member.phone, pin: "246810" } })).status).toBe(200);
});

test("rejecting an approved member asks first; edit keeps the form on errors", async ({ page }) => {
  const { member } = await signup(`Татгалзах ${uid()}`, { approve: true });
  const other = await signup(`Өөр ${uid()}`);
  await loginAs(page, undefined, `/members?q=${encodeURIComponent(member.name)}`);
  await row(page, member.id).getByRole("button", { name: "Татгалзах", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "Батлагдсан гишүүнээс татгалзах уу?" });
  await confirm.getByRole("button", { name: "Болих" }).click();
  await expect(row(page, member.id).getByText("Батлагдсан")).toBeVisible();
  await row(page, member.id).getByRole("button", { name: "Татгалзах", exact: true }).click();
  await confirm.getByRole("button", { name: "Татгалзах" }).click();
  await expect(row(page, member.id).getByText("Татгалзсан")).toBeVisible();

  await row(page, member.id).getByRole("button", { name: "Засах", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Гишүүний мэдээлэл засах" });
  await dialog.getByLabel("Хот / аймаг").fill("Эрдэнэт");
  await dialog.getByLabel("Утас (8 оронтой)").fill(other.member.phone);
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog.getByRole("alert")).toContainText("бүртгэгдсэн");
  await expect(dialog.getByLabel("Хот / аймаг")).toHaveValue("Эрдэнэт");
  await dialog.getByLabel("Утас (8 оронтой)").fill(member.phone);
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, member.id)).toContainText("Эрдэнэт");
});

test("deleting a member warns that registrations go too", async ({ page }) => {
  const { member, memberToken } = await signup(`Устгах ${uid()}`, { approve: true });
  const a = await makeActivity({});
  await call("POST", "/api/app/registrations", { token: memberToken, body: { activityId: a.id } });
  await loginAs(page, undefined, `/members?q=${encodeURIComponent(member.name)}`);
  await row(page, member.id).getByRole("button", { name: `${member.name}-г устгах` }).click();
  const dialog = page.getByRole("dialog", { name: "Гишүүнийг устгах уу?" });
  await expect(dialog).toContainText("Түүний бүх бүртгэл хамт устна.");
  await dialog.getByRole("button", { name: "Устгах" }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, member.id)).toHaveCount(0);
  expect((await call("GET", `/api/admin/registrations?activityId=${a.id}`, { token: await adminToken() })).body).toMatchObject({ total: 0 });
});

test("filters and paging live in the URL and use the API", async ({ page }) => {
  await loginAs(page, undefined, "/members");
  await page.getByLabel("Хайх").fill("Хуудас Гишүүн");
  await expect(page).toHaveURL(/q=%D0%A5/);
  await expect(page.locator(".pager")).toContainText("1–20 / нийт 25");
  await expect(page.locator("tbody tr")).toHaveCount(20);
  await page.getByRole("button", { name: "Дараах" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator(".pager")).toContainText("21–25 / нийт 25");
  await expect(page.locator("tbody tr")).toHaveCount(5);
  // Newest first; the seeded rows share one time, so the lowest ids come last
  await expect(page.getByText("Хуудас Гишүүн 01", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator(".pager")).toContainText("21–25 / нийт 25");
  await expect(page.getByLabel("Хайх")).toHaveValue("Хуудас Гишүүн");

  // Changing a filter returns to page 1
  await page.getByLabel("Карт", { exact: true }).selectOption("gold");
  await expect(page).not.toHaveURL(/page=2/);
  await expect(page).toHaveURL(/tier=gold/);
  await expect(page.getByText("Хайлтад тохирох гишүүн олдсонгүй.")).toBeVisible();
});

test("CSV export downloads a file with the token", async ({ page }) => {
  await loginAs(page, undefined, "/members?status=pending");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV татах" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^gishuud-\d{4}-\d{2}-\d{2}\.csv$/);
  const text = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString("utf8"));
  expect(text).toContain("Гишүүний №");
  expect(text).toContain("Хуудас Гишүүн");
  expect(text).not.toContain("Батлагдсан");
});

test("times are shown in Ulaanbaatar time on a computer in New York", async ({ page }) => {
  const { member } = await signup(`Цаг ${uid()}`);
  await loginAs(page, undefined, `/members?q=${encodeURIComponent(member.name)}`);
  const created = (await call<MemberRow & { createdAt: string }>("GET", `/api/admin/members/${member.id}`, { token: await adminToken() })).body.createdAt;
  const ub = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ulaanbaatar", dateStyle: "short", timeStyle: "short" }).format(new Date(created));
  expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe("America/New_York");
  await expect(row(page, member.id)).toContainText(ub);
});
