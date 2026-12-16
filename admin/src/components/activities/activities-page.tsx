"use client";

import { Eye, EyeOff, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useConfirm } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { FilterSelect, SearchBox } from "@/components/search-box";
import { Badge, DataView, Empty, Pager } from "@/components/states";
import { api, toQuery } from "@/lib/api";
import { plainDate } from "@/lib/format";
import { errorText, invalidate, useFetch, useQueryState } from "@/lib/hooks";
import { KINDS, type ColumnKey } from "@/lib/kinds";
import { toast } from "@/lib/toast";
import type { Activity, Kind, Page } from "@/lib/types";
import { ActivityForm } from "./activity-form";

function cell(a: Activity, key: ColumnKey) {
  switch (key) {
    case "days":
      return a.days ? `${a.days} өдөр` : "—";
    case "date":
      return plainDate(a.date);
    case "deadline":
      return plainDate(a.deadline);
    default:
      return a[key] || "—";
  }
}

export function ActivitiesPage({ kind }: { kind: Kind }) {
  const cfg = KINDS[kind];
  const qs = useQueryState();
  const q = qs.get("q");
  const published = qs.get("published");
  const load = useFetch<Page<Activity>>(`/activities${toQuery({ kind, q, published, page: qs.page })}`);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [toggling, setToggling] = useState<number | null>(null);
  const [confirmDialog, confirm] = useConfirm();
  // ?new=1 (from the dashboard's quick actions) opens the create form
  const creating = qs.get("new") === "1";

  async function togglePublished(a: Activity) {
    if (toggling) return;
    setToggling(a.id);
    try {
      await api(`/activities/${a.id}/published`, { method: "PUT", body: { published: !a.published } });
      invalidate();
      toast(a.published ? "Нуугдлаа. Апп дээр харагдахгүй." : "Нийтлэгдлээ.");
    } catch (e) {
      toast(errorText(e));
    } finally {
      setToggling(null);
    }
  }

  return (
    <>
      <PageHeader title={cfg.label} subtitle={cfg.subtitle} />
      <section className="card panel">
        <div className="headrow">
          <h2>
            {cfg.label} {load.data && <Badge>{load.data.total}</Badge>}
          </h2>
          <div className="filters">
            <SearchBox label="Хайх" placeholder="Нэр, ангилал, байршил…" value={q} onChange={(v) => qs.set({ q: v })} />
            <FilterSelect
              label="Төлөв"
              value={published}
              onChange={(v) => qs.set({ published: v })}
              options={[
                ["", "Бүгд"],
                ["true", "Нийтлэгдсэн"],
                ["false", "Ноорог"],
              ]}
            />
            <button type="button" className="btn" onClick={() => qs.set({ new: 1 }, true)}>
              <Plus size={15} aria-hidden /> {cfg.newLabel}
            </button>
          </div>
        </div>
        <DataView load={load}>
          {(data) => (
            <>
              <div className="table-wrap" aria-busy={load.stale}>
                <table className="table">
                  <thead>
                    <tr>
                      {cfg.columns.map((c) => (
                        <th key={c.key} scope="col">
                          {c.label}
                        </th>
                      ))}
                      <th scope="col">Суудал</th>
                      <th scope="col">Бүртгэл</th>
                      <th scope="col">Төлөв</th>
                      <th scope="col">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((a) => (
                      <tr key={a.id} data-testid={`activity-${a.id}`}>
                        {cfg.columns.map((c) =>
                          c.key === "title" ? (
                            <td key={c.key}>
                              <strong>{a.title}</strong>
                              <small>{[a.category, a.place].filter(Boolean).join(" · ") || "—"}</small>
                            </td>
                          ) : (
                            <td key={c.key} className={["date", "deadline", "time", "days"].includes(c.key) ? "nowrap" : undefined}>
                              {cell(a, c.key)}
                            </td>
                          ),
                        )}
                        <td>
                          <strong>
                            {a.usedSeats} / {a.capacity}
                          </strong>
                          <small>
                            {a.freeSeats} сул{a.teamSize ? ` · баг ${a.teamSize} хүн` : ""}
                          </small>
                        </td>
                        <td>{a.registrationOpen ? <Badge tone="green">Нээлттэй</Badge> : <Badge tone="red">Хаагдсан</Badge>}</td>
                        <td>{a.published ? <Badge tone="green">Нийтлэгдсэн</Badge> : <Badge>Ноорог</Badge>}</td>
                        <td>
                          <div className="stack">
                            <button type="button" className="btn sm soft" onClick={() => setEditing(a)}>
                              <Pencil size={13} aria-hidden /> Засах
                            </button>
                            <button type="button" className="btn sm ghost" disabled={toggling === a.id} onClick={() => togglePublished(a)}>
                              {a.published ? <EyeOff size={13} aria-hidden /> : <Eye size={13} aria-hidden />} {a.published ? "Нуух" : "Нийтлэх"}
                            </button>
                            <Link className="btn sm ghost" href={`/registrations?activityId=${a.id}`}>
                              <ListChecks size={13} aria-hidden /> Бүртгэл
                            </Link>
                            <button
                              type="button"
                              className="btn sm danger"
                              onClick={() =>
                                confirm({
                                  title: "Устгах уу?",
                                  message: (
                                    <>
                                      <b>{a.title}</b>-г бүр мөсөн устгана. Бүртгэлтэй бол устгах боломжгүй, оронд нь нууна уу.
                                    </>
                                  ),
                                  confirmLabel: "Устгах",
                                  danger: true,
                                  action: () => api(`/activities/${a.id}`, { method: "DELETE" }),
                                  success: "Устгагдлаа.",
                                })
                              }
                            >
                              <Trash2 size={13} aria-hidden /> Устгах
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!data.items.length && <Empty>{q || published ? "Хайлтад тохирох зүйл олдсонгүй." : "Жагсаалт хоосон байна."}</Empty>}
              </div>
              <Pager data={data} onPage={(page) => qs.set({ page }, true)} />
            </>
          )}
        </DataView>
      </section>
      {(creating || editing) && (
        <ActivityForm
          key={editing ? `edit-${editing.id}` : "new"}
          kind={kind}
          initial={editing ?? undefined}
          onClose={() => {
            setEditing(null);
            if (creating) qs.set({ new: null }, true);
          }}
        />
      )}
      {confirmDialog}
    </>
  );
}

