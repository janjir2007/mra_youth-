import { API_URL } from "./api";

// Every date and time is shown in Ulaanbaatar time, whatever the computer's timezone is.
const TZ = "Asia/Ulaanbaatar";
const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function parts(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  return Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
}

// Timestamp (createdAt) → "2026-12-17 07:30"
export function dateTime(value: string | Date): string {
  const p = parts(value);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

// Timestamp → "2026-12-17"
export function ubDate(value: string | Date = new Date()): string {
  const p = parts(value);
  return `${p.year}-${p.month}-${p.day}`;
}

// Activity dates are plain calendar dates ("2026-12-20"): never convert them through a timezone.
export const plainDate = (value: string | null | undefined) => value || "—";

export const PRESETS = ["mlbb", "research", "cad", "tender"] as const;
export const isPreset = (image: string) => (PRESETS as readonly string[]).includes(image);

export function imageSrc(image: string): string {
  if (!image) return "";
  if (isPreset(image)) return `/presets/${image}.webp`;
  return image.startsWith("/uploads/") ? `${API_URL}${image}` : "";
}

export const TIER_LABELS = { basic: "BASIC", plus: "PLUS", gold: "GOLD" } as const;
export const MEMBER_STATUS = {
  pending: { label: "Хүлээгдэж байна", tone: "yellow" },
  approved: { label: "Батлагдсан", tone: "green" },
  rejected: { label: "Татгалзсан", tone: "red" },
} as const;
