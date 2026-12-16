"use client";

import { Check, Download, FileText, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useConfirm } from "@/components/confirm";
import { FormError, Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { FilterSelect, SearchBox } from "@/components/search-box";
import { Badge, DataView, Empty, Pager } from "@/components/states";
import { api, download, fetchAll, toQuery } from "@/lib/api";
import { dateTime, plainDate, ubDate } from "@/lib/format";
import { errorText, invalidate, useBusy, useFetch, useLoad, useQueryState } from "@/lib/hooks";
import { KIND_LABELS } from "@/lib/kinds";
import { toast } from "@/lib/toast";
import type { Activity, Kind, Page, Registration, RegStatus } from "@/lib/types";

const STATUS: Record<RegStatus, { label: string; tone: "green" | "yellow" | "red" }> = {
  pending: { label: "Хүлээгдэж байна", tone: "yellow" },
  approved: { label: "Батлагдсан", tone: "green" },
  rejected: { label: "Татгалзсан", tone: "red" },
};

export function RegistrationsPage() {
  const qs = useQueryState();
  const filters = { q: qs.get("q"), kind: qs.get("kind"), activityId: qs.get("activityId"), status: qs.get("status") };
  const load = useFetch<Page<Registration>>(`/registrations${toQuery({ ...filters, page: qs.page })}`);
  // Every activity (all pages) for the filter, so none is missing from the list
  const activities = useLoad<Activity[]>(`all-activities:${filters.kind}`, () => fetchAll<Activity>(`/activities${toQuery({ kind: filters.kind })}`));
  const [detail, setDetail] = useState<Registration | null>(null);
  const [rejecting, setRejecting] = useState<Registration | null>(null);
  const [working, setWorking] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [confirmDialog, confirm] = useConfirm();

  async function approve(r: Registration) {
    if (working) return;
    setWorking(r.id);
    try {
      await api(`/registrations/${r.id}/approve`, { method: "POST" });
      toast("Бүртгэл батлагдлаа.");
    } catch (e) {
      toast(errorText(e));
    } finally {
      invalidate();
      setWorking(null);
    }
  }

  async function exportCsv() {
    setExporting(true);
    try {
      await download(`/registrations/export${toQuery(filters)}`, `burtgel-${ubDate()}.csv`);
    } catch (e) {
      toast(errorText(e));
    } finally {
      setExporting(false);
    }
  }

  const activityOptions: [string, string][] = [
    ["", "Бүгд"],
    ...(activities.data ?? []).map((a): [string, string] => [String(a.id), `${a.title} · ${a.date}`]),
  ];
  // A link from an activity can point to one that is not loaded yet
  if (filters.activityId && !activityOptions.some(([v]) => v === filters.activityId)) {
    activityOptions.push([filters.activityId, activities.data ? "Олдсонгүй" : "Ачаалж байна…"]);
  }

  return (
    <>
      <PageHeader
        title="Бүртгэлүүд"
        subtitle="Workshop, сургалт, Event, уулзалтын ирсэн бүртгэлүүд."
        actions={
          <button type="button" className="btn soft" onClick={exportCsv} disabled={exporting}>
            <Download size={15} aria-hidden /> {exporting ? "Татаж байна…" : "CSV татах"}
          </button>
        }
      />
      <section className="card panel">
        <div className="headrow">
          <h2>Ирсэн бүртгэлүүд {load.data && <Badge>{load.data.total}</Badge>}</h2>
          <div className="filters">
            <SearchBox label="Хайх" placeholder="Гишүүн, утас, баг, арга хэмжээ…" value={filters.q} onChange={(v) => qs.set({ q: v })} />
            <FilterSelect
              label="Төрөл"
              value={filters.kind}
              onChange={(v) => qs.set({ kind: v, activityId: null })}
              options={[["", "Бүгд"], ...(Object.keys(KIND_LABELS) as Kind[]).map((k): [string, string] => [k, KIND_LABELS[k]])]}
            />
            <FilterSelect label="Арга хэмжээ" value={filters.activityId} onChange={(v) => qs.set({ activityId: v })} options={activityOptions} />
            <FilterSelect
              label="Төлөв"
              value={filters.status}
              onChange={(v) => qs.set({ status: v })}
              options={[["", "Бүгд"], ["pending", "Хүлээгдэж байна"], ["approved", "Батлагдсан"], ["rejected", "Татгалзсан"]]}
            />
          </div>
        </div>
        <DataView load={load}>
          {(data) => (
            <>
              <div className="table-wrap" aria-busy={load.stale}>
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Гишүүн</th>
                      <th scope="col">Төрөл</th>
                      <th scope="col">Workshop / Event</th>
                      <th scope="col">Баг</th>
                      <th scope="col">Илгээсэн</th>
                      <th scope="col">Төлөв</th>
                      <th scope="col">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((r) => {
                      const busy = working === r.id;
                      return (
                        <tr key={r.id} data-testid={`registration-${r.id}`}>
                          <td>
                            <strong>{r.member.name}</strong>
                            <small>
                              {r.member.phone}
                              {r.member.memberNo ? ` · № ${r.member.memberNo}` : ""}
                            </small>
                          </td>
                          <td>{KIND_LABELS[r.activity.kind]}</td>
                          <td>
                            <strong>{r.activity.title}</strong>
                            <small>{plainDate(r.activity.date)}</small>
                          </td>
                          <td>{r.teamName ? <><strong>{r.teamName}</strong><small>{r.players.length} тоглогч</small></> : "—"}</td>
                          <td>{dateTime(r.createdAt)}</td>
                          <td>
                            <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                            {r.adminNote && <small title={r.adminNote}>Тайлбартай</small>}
                          </td>
                          <td>
                            <div className="stack">
                              <button type="button" className="btn sm soft" onClick={() => setDetail(r)}>
                                <FileText size={13} aria-hidden /> Дэлгэрэнгүй
                              </button>
                              {r.status !== "approved" && (
                                <button type="button" className="btn sm" disabled={busy} onClick={() => approve(r)}>
                                  <Check size={13} aria-hidden /> Батлах
                                </button>
                              )}
                              {r.status !== "rejected" && (
                                <button type="button" className="btn sm danger" disabled={busy} onClick={() => setRejecting(r)}>
                                  <X size={13} aria-hidden /> Татгалзах
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn sm ghost danger-text"
                                disabled={busy}
                                aria-label="Бүртгэл устгах"
                                onClick={() =>
                                  confirm({
                                    title: "Бүртгэл устгах уу?",
                                    message: (
                                      <>
                                        <b>{r.member.name}</b>-ийн «{r.activity.title}» бүртгэл бүр мөсөн устгагдана.
                                      </>
                                    ),
                                    confirmLabel: "Устгах",
                                    danger: true,
                                    action: () => api(`/registrations/${r.id}`, { method: "DELETE" }),
                                    success: "Бүртгэл устгагдлаа.",
                                  })
                                }
                              >
                                <Trash2 size={13} aria-hidden />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!data.items.length && (
                  <Empty>{Object.values(filters).some(Boolean) ? "Хайлтад тохирох бүртгэл олдсонгүй." : "Одоогоор бүртгэл ирээгүй."}</Empty>
                )}
              </div>
              <Pager data={data} onPage={(page) => qs.set({ page }, true)} />
            </>
          )}
        </DataView>
      </section>
      {detail && <Detail reg={detail} onClose={() => setDetail(null)} />}
      {rejecting && <RejectForm reg={rejecting} onClose={() => setRejecting(null)} />}
      {confirmDialog}
    </>
  );
}

function Detail({ reg, onClose }: { reg: Registration; onClose: () => void }) {
  const s = STATUS[reg.status];
  return (
    <Modal
      title="Бүртгэлийн дэлгэрэнгүй"
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Хаах
        </button>
      }
    >
      <dl className="details">
        <dt>Гишүүн</dt>
        <dd>
          {reg.member.name} · {reg.member.phone}
          {reg.member.memberNo ? ` · № ${reg.member.memberNo}` : ""}
        </dd>
        <dt>{KIND_LABELS[reg.activity.kind]}</dt>
        <dd>
          {reg.activity.title} · {plainDate(reg.activity.date)}
        </dd>
        <dt>Илгээсэн</dt>
        <dd>{dateTime(reg.createdAt)}</dd>
        <dt>Төлөв</dt>
        <dd>
          <span className={`badge ${s.tone}`}>{s.label}</span>
        </dd>
        {reg.adminNote && (
          <>
            <dt>Админы тайлбар</dt>
            <dd>{reg.adminNote}</dd>
          </>
        )}
        {reg.teamName && (
          <>
            <dt>Багийн нэр</dt>
            <dd>
              <b>{reg.teamName}</b>
            </dd>
          </>
        )}
      </dl>
      {reg.players.length > 0 ? (
        <div className="table-wrap players">
          <table className="table compact">
            <caption className="sr-only">Тоглогчид</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Тоглогч</th>
                <th scope="col">Тоглоомын ID</th>
              </tr>
            </thead>
            <tbody>
              {reg.players.map((p, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    {p.name}
                    {i === 0 && <small>Ахлагч</small>}
                  </td>
                  <td>{p.gameId || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="note">Ганцаарчилсан бүртгэл.</p>
      )}
    </Modal>
  );
}

function RejectForm({ reg, onClose }: { reg: Registration; onClose: () => void }) {
  const [note, setNote] = useState(reg.adminNote);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();
  const submit = () =>
    run(async () => {
      setError(null);
      try {
        await api(`/registrations/${reg.id}/reject`, { method: "POST", body: { adminNote: note.trim() } });
        invalidate();
        toast("Бүртгэл татгалзагдлаа.");
        onClose();
      } catch (e) {
        setError(errorText(e));
      }
    });
  return (
    <Modal
      title="Бүртгэлээс татгалзах"
      onClose={onClose}
      busy={busy}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Болих
          </button>
          <button type="submit" className="btn danger-solid" disabled={busy}>
            {busy ? "Түр хүлээнэ үү…" : "Татгалзах"}
          </button>
        </>
      }
    >
      <p className="confirm-text">
        <b>{reg.member.name}</b>-ийн «{reg.activity.title}» бүртгэлээс татгалзах уу? Суудал нь чөлөөлөгдөнө.
      </p>
      <div className="field">
        <label htmlFor="admin-note">Тайлбар (заавал биш, гишүүнд харагдана)</label>
        <textarea id="admin-note" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} data-autofocus />
      </div>
      <FormError message={error} />
    </Modal>
  );
}
