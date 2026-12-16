import { expect, test } from "@playwright/test";
import { adminToken, call, loginAs, STAFF, SUPER, TOKEN_KEY, uid } from "./helpers";

test("wrong login shows the API message, right login opens the dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Нэвтрэх нэр").fill(SUPER.username);
  await page.getByLabel("Нууц үг").fill("definitely-wrong");
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Нэвтрэх нэр эсвэл нууц үг буруу байна.");

  await page.getByLabel("Нууц үг").fill(SUPER.password());
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Хянах самбар", level: 1 })).toBeVisible();
  await expect(page.getByText("Хүлээгдэж буй хүсэлт")).toBeVisible();
});

test("every page needs a login and returns to it afterwards", async ({ page }) => {
  await page.goto("/members?status=pending");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Нэвтрэх нэр").fill(SUPER.username);
  await page.getByLabel("Нууц үг").fill(SUPER.password());
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  await expect(page).toHaveURL(/\/members\?status=pending$/);
});

test("too many attempts show the 429 message clearly", async ({ page }) => {
  const username = `nobody-${uid()}`;
  await page.goto("/login");
  // Same browser, same IP as the form: 10 failures fill the limit
  await page.evaluate(async (u) => {
    for (let i = 0; i < 10; i++) {
      await fetch("http://localhost:4201/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: u, password: "wrong-password" }) });
    }
  }, username);
  await page.getByLabel("Нэвтрэх нэр").fill(username);
  await page.getByLabel("Нууц үг").fill("wrong-password");
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  const alert = page.locator("form").getByRole("alert");
  await expect(alert).toContainText("Түр хаагдсан");
  await expect(alert).toContainText("хэт олон");
  await expect(alert).toHaveClass(/warn/);
});

test("logout returns to /login", async ({ page }) => {
  await loginAs(page);
  await page.locator(".side-foot").getByRole("button", { name: "Гарах" }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate((k) => localStorage.getItem(k), TOKEN_KEY)).toBeNull();
});

test("a 401 from the API logs out and explains why", async ({ page }) => {
  const name = `pw${uid()}`;
  const token = await adminToken();
  await call("POST", "/api/admin/admins", { token, body: { name: "Нууц үг тест", username: name, password: "first-pass-1", role: "staff" } });
  const who = { username: name, password: () => "first-pass-1" };
  const myToken = await loginAs(page, who, "/members");
  // Elsewhere the password changes: this browser's token is now revoked
  await call("PUT", "/api/admin/me/password", { token: myToken, body: { currentPassword: "first-pass-1", newPassword: "second-pass-2" } });
  await page.getByRole("button", { name: "Шинэчлэх" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator("form").getByRole("alert")).toContainText("Нэвтрэлтийн хугацаа дууссан");
});

test("change password keeps this browser logged in with the new token", async ({ page }) => {
  const name = `pw${uid()}`;
  const token = await adminToken();
  await call("POST", "/api/admin/admins", { token, body: { name: "Нууц үг солих", username: name, password: "old-password-1", role: "staff" } });
  await loginAs(page, { username: name, password: () => "old-password-1" });
  const before = await page.evaluate((k) => localStorage.getItem(k), TOKEN_KEY);

  await page.locator(".side-foot").getByRole("button", { name: "Нууц үг солих" }).click();
  const dialog = page.getByRole("dialog", { name: "Нууц үг солих" });
  await dialog.getByLabel("Одоогийн нууц үг").fill("wrong-current");
  await dialog.getByLabel("Шинэ нууц үг (8–72 тэмдэгт)").fill("new-password-2");
  await dialog.getByLabel("Шинэ нууц үг давтах").fill("new-password-2");
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Одоогийн нууц үг буруу");
  // The form keeps what was typed
  await expect(dialog.getByLabel("Шинэ нууц үг давтах")).toHaveValue("new-password-2");

  await dialog.getByLabel("Одоогийн нууц үг").fill("old-password-1");
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog).toBeHidden();
  const after = await page.evaluate((k) => localStorage.getItem(k), TOKEN_KEY);
  expect(after).not.toBe(before);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Хянах самбар", level: 1 })).toBeVisible();
  expect((await call("POST", "/api/admin/login", { body: { username: name, password: "new-password-2" } })).status).toBe(200);
});

test("staff do not see Админууд", async ({ page }) => {
  await loginAs(page, STAFF);
  await expect(page.locator(".nav").getByRole("link", { name: "Гишүүд" })).toBeVisible();
  await expect(page.locator(".nav").getByRole("link", { name: "Админууд" })).toHaveCount(0);
  await page.goto("/admins");
  await expect(page.getByText("Зөвхөн супер админ энэ хэсгийг үзнэ.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Шинэ админ" })).toHaveCount(0);
});

test("superadmin manages admins", async ({ page }) => {
  await loginAs(page, SUPER, "/admins");
  const username = `staff${uid()}`;
  await page.getByRole("button", { name: "Шинэ админ" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Нэр", { exact: true }).fill("Шинэ Ажилтан");
  await dialog.getByLabel("Нэвтрэх нэр").fill(username);
  await dialog.getByLabel("Нууц үг (8–72 тэмдэгт)").fill("staff-pass-9");
  await dialog.getByRole("button", { name: "Хадгалах" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("cell", { name: username })).toBeVisible();
});
