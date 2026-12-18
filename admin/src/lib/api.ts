import { clearToken, getToken } from "./auth";
import type { Page } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://youthapi.teensclub.mn").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Method = "GET" | "POST" | "PUT" | "DELETE";
type Options = { method?: Method; body?: unknown };

async function request(path: string, { method = "GET", body }: Options = {}): Promise<Response> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/admin${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    // Expired or revoked token: log out. Only if it is still the token this request used.
    if (res.status === 401 && path !== "/login" && token && getToken() === token) clearToken(true);
    throw new ApiError(res.status, data?.message || "Алдаа гарлаа. Дахин оролдоно уу.");
  }
  return res;
}

export async function api<T = unknown>(path: string, options?: Options): Promise<T> {
  return (await request(path, options)).json();
}

// Every page of a list, for drop-downs that must offer every option.
export async function fetchAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const data = await api<Page<T>>(`${path}${path.includes("?") ? "&" : "?"}limit=100&page=${page}`);
    items.push(...data.items);
    if (page >= data.pages) return items;
  }
}

// CSV needs the token, so it is fetched and saved as a file.
export async function download(path: string, filename: string) {
  const url = URL.createObjectURL(await (await request(path)).blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toQuery(params: Record<string, string | number | boolean | undefined | null>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}
