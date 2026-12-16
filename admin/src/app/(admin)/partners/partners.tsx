"use client";

import { CrudPage, type CrudConfig } from "@/components/crud-page";
import type { Partner } from "@/lib/types";

const config: CrudConfig<Partner> = {
  path: "/partners",
  title: "Discount",
  subtitle: "Гишүүдийн хөнгөлөлттэй хамтрагчид.",
  newLabel: "Шинэ хамтрагч",
  searchPlaceholder: "Байгууллага, төрөл…",
  columns: [
    { label: "Байгууллага", render: (p) => <><strong>{p.name}</strong>{p.description && <small>{p.description}</small>}</> },
    { label: "Төрөл", render: (p) => p.kind || "—" },
    { label: "Хөнгөлөлт (%)", render: (p) => <strong>−{p.discount}%</strong> },
  ],
  fields: [
    { key: "name", label: "Байгууллагын нэр", required: true, maxLength: 255 },
    { key: "kind", label: "Ангилал", maxLength: 100 },
    { key: "discount", label: "Хөнгөлөлт (%)", type: "number", min: 0, max: 100 },
    { key: "description", label: "Тайлбар", type: "textarea", maxLength: 2000 },
    { key: "published", label: "Нийтлэх (апп дээр харагдана)", type: "checkbox" },
  ],
  defaults: { discount: "20", published: true },
  publishToggle: true,
  name: (p) => p.name,
};

export function PartnersPage() {
  return <CrudPage config={config} />;
}
