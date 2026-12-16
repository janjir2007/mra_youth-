import { expect, test } from "@playwright/test";
import { expectNoSideScroll, loginAs, SUPER } from "./helpers";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("phone-sized screen: login, menu, lists and forms fit", async ({ page }) => {
  await page.goto("/login");
  await expectNoSideScroll(page);
  await page.getByLabel("Нэвтрэх нэр").fill(SUPER.username);
  await page.getByLabel("Нууц үг").fill(SUPER.password());
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expectNoSideScroll(page);

  // The side menu becomes a row at the top; logout stays reachable
  const nav = page.locator(".nav");
  await expect(nav).toBeVisible();
  await expect(page.locator(".side-foot")).toBeHidden();
  await expect(page.locator(".mobile-account").getByRole("button", { name: "Гарах" })).toBeVisible();

  await nav.getByRole("link", { name: "Гишүүд" }).click();
  await expect(page.getByRole("heading", { name: "Гишүүд", level: 1 })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  // Hidden labels inside the scrolling table must not widen the page
  await expect(page.locator("tbody tr").first().locator("select")).toBeAttached();
  await expectNoSideScroll(page);
  // The current page is scrolled into view in the menu row
  const active = await nav.locator("a.active").boundingBox();
  expect(active!.x).toBeGreaterThanOrEqual(0);
  expect(active!.x + active!.width).toBeLessThanOrEqual(390);

  await page.goto("/events");
  await page.getByRole("button", { name: "Шинэ Event" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");

  await loginAs(page, SUPER, "/registrations");
  await expectNoSideScroll(page);
  await page.locator(".mobile-account").getByRole("button", { name: "Гарах" }).click();
  await expect(page).toHaveURL(/\/login/);
});
