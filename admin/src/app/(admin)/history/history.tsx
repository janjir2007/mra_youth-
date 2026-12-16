"use client";

import { CrudPage, type CrudConfig } from "@/components/crud-page";
import type { HistoryItem } from "@/lib/types";

const config: CrudConfig<HistoryItem> = {
  path: "/history",
  title: "МЗЗХ түүх",
  subtitle: "Холбооны түүхийн контентыг засах.",
  newLabel: "Шинэ он цаг",
  searchPlaceholder: "Он, гарчиг, тайлбар…",
  columns: [
    { label: "Он", render: (h) => <strong>{h.year}</strong> },
    { label: "Гарчиг", render: (h) => h.title },
    { label: "Тайлбар", render: (h) => (h.text.length > 80 ? `${h.text.slice(0, 80)}…` : h.text || "—") },
    { label: "Дараалал", render: (h) => h.sortOrder },
  ],
  fields: [
    { key: "year", label: "Он", required: true, maxLength: 20 },
    { key: "title", label: "Гарчиг", required: true, maxLength: 255 },
    { key: "sortOrder", label: "Дараалал (бага нь эхэнд)", type: "number", min: -100000, max: 100000 },
    { key: "text", label: "Тайлбар", type: "textarea", maxLength: 5000 },
  ],
  defaults: { sortOrder: "0" },
  name: (h) => `${h.year} · ${h.title}`,
};

export function HistoryPage() {
  return <CrudPage config={config} />;
}
