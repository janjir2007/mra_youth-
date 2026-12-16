import { expect, type Page } from "@playwright/test";
import path from "node:path";

export const API = "http://localhost:4201";
export const TOKEN_KEY = "road-youth-admin-token";
export const SUPER = { username: "e2e-super", password: () => process.env.E2E_ADMIN_PASSWORD! };
export const STAFF = { username: "e2e-staff", password: () => process.env.E2E_STAFF_PASSWORD! };

type Opts = { token?: string; body?: unknown };

// Direct API calls (Node side) to set up data for a test
export async function call<T = unknown>(method: string, url: string, { token, body }: Opts = {}): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(API + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // CSV or empty
  }
  return { status: res.status, body: data as T };
}

export async function adminToken(who = SUPER): Promise<string> {
  const res = await call<{ token: string }>("POST", "/api/admin/login", { body: { username: who.username, password: who.password() } });
  expect(res.status, "admin login").toBe(200);
  return res.body.token;
}

// Logs the browser in without the login form (the form has its own tests)
export async function loginAs(page: Page, who = SUPER, to = "/dashboard") {
  const token = await adminToken(who);
  await page.goto("/login");
  await page.evaluate(([k, t]) => localStorage.setItem(k, t), [TOKEN_KEY, token]);
  await page.goto(to);
  await expect(page.locator(".sidebar")).toBeVisible();
  return token;
}

let seq = 0;
const unique = () => `${Date.now() % 100000}${seq++}`.slice(-6);
export const phone = () => `8${String(Date.now()).slice(-4)}${String(seq++ % 1000).padStart(3, "0")}`;

export type MemberRow = { id: number; name: string; phone: string; memberNo: number | null; tier: string; status: string };

export async function signup(name: string, { approve = false } = {}) {
  const body = { name, phone: phone(), role: "Замын инженер", city: "Дархан", pin: "123456" };
  const res = await call<{ token: string; member: MemberRow }>("POST", "/api/app/auth/signup", { body });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  let member = res.body.member;
  if (approve) member = (await call<MemberRow>("POST", `/api/admin/members/${member.id}/approve`, { token: await adminToken() })).body;
  return { member, memberToken: res.body.token, pin: body.pin };
}

export type ActivityRow = { id: number; title: string; image: string; teamSize: number | null; usedSeats: number; published: boolean };

export async function makeActivity(fields: Record<string, unknown>) {
  const res = await call<ActivityRow>("POST", "/api/admin/activities", {
    token: await adminToken(),
    body: { kind: "workshop", title: `Тест ${unique()}`, date: futureDate(10), capacity: 10, ...fields },
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body;
}

export function futureDate(days: number) {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

export const uid = unique;
export const fixture = (name: string) => path.join(__dirname, "fixtures", name);

// The page never scrolls sideways (tables scroll inside their own box)
export async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
