"use client";

import { Check, Download, KeyRound, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useConfirm } from "@/components/confirm";
import { FormError, Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { FilterSelect, SearchBox } from "@/components/search-box";
import { Badge, DataView, Empty, Pager } from "@/components/states";
import { api, download, toQuery } from "@/lib/api";
import { dateTime, MEMBER_STATUS, TIER_LABELS, ubDate } from "@/lib/format";
import { errorText, invalidate, useBusy, useFetch, useQueryState } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import type { Member, Page, Tier } from "@/lib/types";

export function MembersPage() {
  const qs = useQueryState();
  const filters = { q: qs.get("q"), status: qs.get("status"), tier: qs.get("tier") };
  const load = useFetch<Page<Member>>(`/members${toQuery({ ...filters, page: qs.page })}`);
  const [editing, setEditing] = useState<Member | null>(null);
  const [pinFor, setPinFor] = useState<Member | null>(null);
  const [working, setWorking] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [confirmDialog, confirm] = useConfirm();

  // One action per member at a time, so nothing is sent twice
  // work returns the toast text
  async function act(m: Member, work: () => Promise<string>) {
    if (working) return;
    setWorking(m.id);
    try {
      const message = await work();
      invalidate();
      toast(message);
    } catch (e) {
      toast(errorText(e));
      invalidate();
    } finally {
      setWorking(null);
    }
  }

  const approve = (m: Member) =>
    act(m, async () => {
      const res = await api<Member>(`/members/${m.id}/approve`, { method: "POST" });
      return `${res.name} батлагдлаа. Гишүүний № ${res.memberNo}`;
    });

  function reject(m: Member) {
    const run = () => api(`/members/${m.id}/reject`, { method: "POST" });
    if (m.status !== "approved") return act(m, () => run().then(() => "Хүсэлт татгалзагдлаа."));
    confirm({
      title: "Батлагдсан гишүүнээс татгалзах уу?",
      message: (
        <>
          <b>{m.name}</b> (№ {m.memberNo}) гишүүнчлэлээс хасагдана. Шинэ бүртгэл хийх боломжгүй болно. Гишүүний дугаар нь хадгалагдаж, дахин батлахад
          хэвээр үлдэнэ.
        </>
      ),
      confirmLabel: "Татгалзах",
      danger: true,
      action: run,
      success: "Гишүүнээс татгалзлаа.",
    });
  }

  async function exportCsv() {
    setExporting(true);
    try {
      await download(`/members/export${toQuery(filters)}`, `gishuud-${ubDate()}.csv`);
    } catch (e) {
      toast(errorText(e));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Гишүүд"
        subtitle="Гишүүнчлэлийг батлах, дугаар ба эрх олгох."
        actions={
          <button type="button" className="btn soft" onClick={exportCsv} disabled={exporting}>
            <Download size={15} aria-hidden /> {exporting ? "Татаж байна…" : "CSV татах"}
          </button>
        }
      />
      <section className="card panel">
        <div className="headrow">
          <h2>Гишүүд {load.data && <Badge>{load.data.total}</Badge>}</h2>
          <div className="filters">
            <SearchBox label="Хайх" placeholder="Нэр, утас, дугаар…" value={filters.q} onChange={(v) => qs.set({ q: v })} />
            <FilterSelect
              label="Төлөв"
              value={filters.status}
              onChange={(v) => qs.set({ status: v })}
              options={[["", "Бүгд"], ["pending", "Хүлээгдэж байна"], ["approved", "Батлагдсан"], ["rejected", "Татгалзсан"]]}
            />
            <FilterSelect
              label="Карт"
              value={filters.tier}
              onChange={(v) => qs.set({ tier: v })}
              options={[["", "Бүгд"], ["basic", "BASIC"], ["plus", "PLUS"], ["gold", "GOLD"]]}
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
                      <th scope="col">Утас</th>
                      <th scope="col">Мэргэжил</th>
                      <th scope="col">Дугаар</th>
                      <th scope="col">Карт</th>
                      <th scope="col">Төлөв</th>
                      <th scope="col">Шийдвэр</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((m) => {
                      const s = MEMBER_STATUS[m.status];
                      const busy = working === m.id;
                      return (
                        <tr key={m.id} data-testid={`member-${m.id}`}>
                          <td>
                            <strong>{m.name}</strong>
                            <small>
                              {m.city} · {dateTime(m.createdAt)}
                            </small>
                          </td>
                          <td>{m.phone}</td>
                          <td>
                            {m.role}
                            {m.company && <small>{m.company}</small>}
                          </td>
                          <td>
                            <strong className="member-no">{m.memberNo ? `№ ${m.memberNo}` : "—"}</strong>
                          </td>
                          <td>
                            <label className="sr-only" htmlFor={`tier-${m.id}`}>
                              {m.name}-ийн карт
                            </label>
                            <select
                              id={`tier-${m.id}`}
                              className="tier-select"
                              value={m.tier}
                              disabled={busy}
                              onChange={(e) => {
                                const tier = e.target.value as Tier;
                                act(m, () => api(`/members/${m.id}/tier`, { method: "PUT", body: { tier } }).then(() => `Карт ${TIER_LABELS[tier]} боллоо.`));
                              }}
                            >
                              {(Object.keys(TIER_LABELS) as Tier[]).map((t) => (
                                <option key={t} value={t}>
                                  {TIER_LABELS[t]}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <Badge tone={s.tone}>{s.label}</Badge>
                          </td>
                          <td>
                            <div className="stack">
                              {m.status !== "approved" && (
                                <button type="button" className="btn sm" disabled={busy} onClick={() => approve(m)}>
                                  <Check size={13} aria-hidden /> Батлах
                                </button>
                              )}
                              {m.status !== "rejected" && (
                                <button type="button" className="btn sm danger" disabled={busy} onClick={() => reject(m)}>
                                  <X size={13} aria-hidden /> Татгалзах
                                </button>
                              )}
                              <button type="button" className="btn sm soft" disabled={busy} onClick={() => setEditing(m)}>
                                <Pencil size={13} aria-hidden /> Засах
                              </button>
                              <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setPinFor(m)}>
                                <KeyRound size={13} aria-hidden /> PIN
                              </button>
                              <button
                                type="button"
                                className="btn sm ghost danger-text"
                                disabled={busy}
                                aria-label={`${m.name}-г устгах`}
                                onClick={() =>
                                  confirm({
                                    title: "Гишүүнийг устгах уу?",
                                    message: (
                                      <>
                                        <b>{m.name}</b> ({m.phone}) бүр мөсөн устгагдана. <b>Түүний бүх бүртгэл хамт устна.</b>
                                        {m.memberNo ? ` Гишүүний № ${m.memberNo} дахин хэнд ч олгогдохгүй.` : ""}
                                      </>
                                    ),
                                    confirmLabel: "Устгах",
                                    danger: true,
                                    action: () => api(`/members/${m.id}`, { method: "DELETE" }),
                                    success: "Гишүүн устгагдлаа.",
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
                {!data.items.length && <Empty>{filters.q || filters.status || filters.tier ? "Хайлтад тохирох гишүүн олдсонгүй." : "Гишүүн алга."}</Empty>}
              </div>
              <Pager data={data} onPage={(page) => qs.set({ page }, true)} />
              <p className="note">Гишүүнийг анх батлахад дараагийн дугаарыг (№1-ээс) олгоно. Дугаар дахин ашиглагдахгүй.</p>
            </>
          )}
        </DataView>
      </section>
      {editing && <MemberForm member={editing} onClose={() => setEditing(null)} />}
      {pinFor && <PinForm member={pinFor} onClose={() => setPinFor(null)} />}
      {confirmDialog}
    </>
  );
}

const FIELDS = [
  ["name", "Овог, нэр", 60],
  ["phone", "Утас (8 оронтой)", 8],
  ["role", "Мэргэжил / чиглэл", 70],
  ["company", "Байгууллага", 80],
  ["city", "Хот / аймаг", 60],
] as const;

function MemberForm({ member, onClose }: { member: Member; onClose: () => void }) {
  const [form, setForm] = useState({ name: member.name, phone: member.phone, role: member.role, company: member.company, city: member.city });
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();
  const submit = () =>
    run(async () => {
      setError(null);
      if (form.name.trim().length < 3) return setError("Овог, нэр 3-аас доошгүй тэмдэгт байна.");
      if (!/^\d{8}$/.test(form.phone.trim())) return setError("Утасны дугаар 8 оронтой байх ёстой.");
      if (!form.role.trim() || !form.city.trim()) return setError("Мэргэжил, хот / аймгаа оруулна уу.");
      try {
        await api(`/members/${member.id}`, { method: "PUT", body: { ...form, phone: form.phone.trim() } });
        invalidate();
        toast("Гишүүний мэдээлэл хадгалагдлаа.");
        onClose();
      } catch (e) {
        setError(errorText(e));
      }
    });
  return (
    <Modal
      title="Гишүүний мэдээлэл засах"
      onClose={onClose}
      busy={busy}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Болих
          </button>
          <button type="submit" className="btn" disabled={busy}>
            {busy ? "Хадгалж байна…" : "Хадгалах"}
          </button>
        </>
      }
    >
      <div className="form-grid">
        {FIELDS.map(([k, label, max]) => (
          <div className="field" key={k}>
            <label htmlFor={`m-${k}`}>{label}</label>
            <input
              id={`m-${k}`}
              value={form[k]}
              maxLength={max}
              inputMode={k === "phone" ? "numeric" : undefined}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <p className="note">Төлөв, карт, гишүүний дугаарыг жагсаалтаас өөрчилнө.</p>
      <FormError message={error} />
    </Modal>
  );
}

function PinForm({ member, onClose }: { member: Member; onClose: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();
  const submit = () =>
    run(async () => {
      setError(null);
      if (!/^\d{6}$/.test(pin)) return setError("PIN яг 6 цифр байна.");
      try {
        await api(`/members/${member.id}/reset-pin`, { method: "POST", body: { pin } });
        toast("PIN шинэчлэгдлээ. Гишүүн бүх төхөөрөмжөөс гарсан.");
        onClose();
      } catch (e) {
        setError(errorText(e));
      }
    });
  return (
    <Modal
      title="PIN шинэчлэх"
      onClose={onClose}
      busy={busy}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Болих
          </button>
          <button type="submit" className="btn" disabled={busy}>
            {busy ? "Хадгалж байна…" : "PIN шинэчлэх"}
          </button>
        </>
      }
    >
      <p className="confirm-text">
        <b>{member.name}</b> ({member.phone})-д шинэ PIN тавих уу? Гишүүн бүх төхөөрөмжөөс гарч, шинэ PIN-ээр дахин нэвтэрнэ. PIN-ийг гишүүнд өөрөө
        дамжуулна уу.
      </p>
      <div className="field">
        <label htmlFor="new-pin">Шинэ PIN (6 цифр)</label>
        <input
          id="new-pin"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          data-autofocus
        />
      </div>
      <FormError message={error} />
    </Modal>
  );
}
