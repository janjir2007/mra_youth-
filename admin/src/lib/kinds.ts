import type { Kind } from "./types";

// Fields and labels per kind, from ROAD_YOUTH_Admin.html FIELDS / entityPage().
export type FieldKey =
  | "title" | "category" | "host" | "company" | "date" | "deadline" | "time" | "days"
  | "place" | "capacity" | "description" | "topics" | "image" | "team" | "published";

export type FieldDef = { key: FieldKey; label: string };
export type ColumnKey = "title" | "category" | "host" | "date" | "time" | "days" | "deadline";

export type KindConfig = {
  kind: Kind;
  path: string;
  label: string;
  one: string;
  subtitle: string;
  newLabel: string;
  presets: string[];
  columns: { key: ColumnKey; label: string }[];
  fields: FieldDef[];
};

export const KINDS: Record<Kind, KindConfig> = {
  workshop: {
    kind: "workshop",
    path: "/workshops",
    label: "Workshop Lab",
    one: "Workshop",
    newLabel: "Шинэ Workshop",
    subtitle: "Workshop үүсгэх, засах, нийтлэх, багтаамж удирдах.",
    presets: [],
    columns: [
      { key: "title", label: "Нэр" },
      { key: "host", label: "Инженер / багш" },
      { key: "date", label: "Огноо" },
      { key: "time", label: "Цаг" },
    ],
    fields: [
      { key: "title", label: "Workshop-ийн нэр" },
      { key: "category", label: "Ангилал" },
      { key: "host", label: "Инженер / багш" },
      { key: "company", label: "Компани" },
      { key: "date", label: "Өдөр" },
      { key: "time", label: "Цаг" },
      { key: "place", label: "Байршил" },
      { key: "capacity", label: "Суудлын тоо" },
      { key: "description", label: "Тайлбар" },
      { key: "topics", label: "Хөтөлбөр (мөр мөрөөр)" },
      { key: "published", label: "Нийтлэх" },
    ],
  },
  event: {
    kind: "event",
    path: "/events",
    label: "Event",
    one: "Event",
    newLabel: "Шинэ Event",
    subtitle: "Тэмцээн, эрдэм шинжилгээний хурал болон арга хэмжээ.",
    presets: ["mlbb", "research"],
    columns: [
      { key: "title", label: "Нэр" },
      { key: "category", label: "Төрөл" },
      { key: "date", label: "Огноо" },
      { key: "deadline", label: "Бүртгэл хаагдах" },
    ],
    fields: [
      { key: "title", label: "Event-ийн нэр" },
      { key: "category", label: "Төрөл" },
      { key: "date", label: "Огноо" },
      { key: "deadline", label: "Бүртгэл хаагдах өдөр" },
      { key: "time", label: "Цаг" },
      { key: "place", label: "Байршил" },
      { key: "capacity", label: "Суудал" },
      { key: "team", label: "Багаар бүртгүүлэх" },
      { key: "description", label: "Тайлбар" },
      { key: "image", label: "Зураг" },
      { key: "published", label: "Нийтлэх" },
    ],
  },
  course: {
    kind: "course",
    path: "/courses",
    label: "Сургалт",
    one: "сургалт",
    newLabel: "Шинэ сургалт",
    subtitle: "IndorCAD, тендер болон бусад сургалтын удирдлага.",
    presets: ["cad", "tender"],
    columns: [
      { key: "title", label: "Сургалт" },
      { key: "host", label: "Багш" },
      { key: "days", label: "Өдөр" },
      { key: "date", label: "Эхлэх огноо" },
    ],
    fields: [
      { key: "title", label: "Сургалтын нэр" },
      { key: "category", label: "Чиглэл" },
      { key: "host", label: "Багш" },
      { key: "days", label: "Хоног" },
      { key: "date", label: "Огноо" },
      { key: "place", label: "Байршил" },
      { key: "capacity", label: "Суудал" },
      { key: "description", label: "Тайлбар" },
      { key: "topics", label: "Хөтөлбөр (мөр мөрөөр)" },
      { key: "image", label: "Зураг" },
      { key: "published", label: "Нийтлэх" },
    ],
  },
  meeting: {
    kind: "meeting",
    path: "/meetings",
    label: "Оюутны уулзалт",
    one: "уулзалт",
    newLabel: "Шинэ уулзалт",
    subtitle: "Инженерүүдийн оройн уулзалтыг товлоно.",
    presets: [],
    columns: [
      { key: "title", label: "Уулзалт" },
      { key: "host", label: "Инженер" },
      { key: "date", label: "Огноо" },
      { key: "time", label: "Цаг" },
    ],
    fields: [
      { key: "title", label: "Уулзалтын нэр" },
      { key: "host", label: "Инженер" },
      { key: "company", label: "Байгууллага" },
      { key: "date", label: "Огноо" },
      { key: "time", label: "Цаг" },
      { key: "place", label: "Байршил" },
      { key: "capacity", label: "Суудал" },
      { key: "description", label: "Тайлбар" },
      { key: "published", label: "Нийтлэх" },
    ],
  },
};

export const KIND_LABELS: Record<Kind, string> = {
  workshop: "Workshop",
  event: "Event",
  course: "Сургалт",
  meeting: "Оюутны уулзалт",
};
