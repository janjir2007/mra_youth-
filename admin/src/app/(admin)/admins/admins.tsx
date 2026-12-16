"use client";

import { Pencil, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import { useConfirm } from "@/components/confirm";
import { FormError, Modal } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { SearchBox } from "@/components/search-box";
import { Badge, DataView, Empty, Pager } from "@/components/states";
import { api, toQuery } from "@/lib/api";
import { useAdmin } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { errorText, invalidate, useBusy, useFetch, useQueryState } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import type { Admin, AdminRole, Page } from "@/lib/types";

const ROLE_LABELS: Record<AdminRole, string> = { superadmin: "Супер админ", staff: "Ажилтан" };

export function AdminsPage() {
  const me = useAdmin();
  if (me.role !== "superadmin") {
    return (
      <>
        <PageHeader title="Админууд" subtitle="Админы эрх үүсгэх, засах, хаах." />
        <div className="card panel state error" role="alert">
          <ShieldAlert size={22} aria-hidden />
          Зөвхөн супер админ энэ хэсгийг үзнэ.
        </div>
      </>
    );
  }
  return <AdminsList me={me} />;
}

function AdminsList({ me }: { me: Admin }) {
  const qs = useQueryState();
  const q = qs.get("q");
  const load = useFetch<Page<Admin>>(`/admins${toQuery({ q, page: qs.page })}`);
  const [editing, setEditing] = useState<Admin | "new" | null>(null);
  const [confirmDialog, confirm] = useConfirm();

  return (
    <>
      <PageHeader title="Админууд" subtitle="Админы эрх үүсгэх, засах, хаах." />
      <section className="card panel">
        <div className="headrow">
          <h2>Админууд {load.data && <Badge>{load.data.total}</Badge>}</h2>
          <div className="filters">
            <SearchBox label="Хайх" placeholder="Нэр, нэвтрэх нэр…" value={q} onChange={(v) => qs.set({ q: v })} />
            <button type="button" className="btn" onClick={() => setEditing("new")}>
              <Plus size={15} aria-hidden /> Шинэ админ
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
                      <th scope="col">Нэр</th>
                      <th scope="col">Нэвтрэх нэр</th>
                      <th scope="col">Эрх</th>
                      <th scope="col">Төлөв</th>
                      <th scope="col">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <strong>
                            {a.name}
                            {a.id === me.id && " (та)"}
                          </strong>
                          <small>Нэмсэн: {dateTime(a.createdAt)}</small>
                        </td>
                        <td>{a.username}</td>
                        <td>{a.role === "superadmin" ? <Badge tone="yellow">{ROLE_LABELS[a.role]}</Badge> : <Badge>{ROLE_LABELS[a.role]}</Badge>}</td>
                        <td>{a.active ? <Badge tone="green">Идэвхтэй</Badge> : <Badge tone="red">Хаагдсан</Badge>}</td>
                        <td>
                          <div className="stack">
                            <button type="button" className="btn sm soft" onClick={() => setEditing(a)}>
                              <Pencil size={13} aria-hidden /> Засах
                            </button>
                            <button
                              type="button"
                              className="btn sm danger"
                              disabled={a.id === me.id}
                              title={a.id === me.id ? "Өөрийгөө устгах боломжгүй" : undefined}
                              onClick={() =>
                                confirm({
                                  title: "Админ устгах уу?",
                                  message: (
                                    <>
                                      <b>{a.name}</b> ({a.username}) системд нэвтрэх эрхээ бүрмөсөн алдана.
                                    </>
                                  ),
                                  confirmLabel: "Устгах",
                                  danger: true,
                                  action: () => api(`/admins/${a.id}`, { method: "DELETE" }),
                                  success: "Админ устгагдлаа.",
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
                {!data.items.length && <Empty>{q ? "Хайлтад тохирох админ олдсонгүй." : "Админ алга."}</Empty>}
              </div>
              <Pager data={data} onPage={(page) => qs.set({ page }, true)} />
            </>
          )}
        </DataView>
      </section>
      {editing && <AdminForm admin={editing === "new" ? null : editing} self={editing !== "new" && editing.id === me.id} onClose={() => setEditing(null)} />}
      {confirmDialog}
    </>
  );
}

function AdminForm({ admin, self, onClose }: { admin: Admin | null; self: boolean; onClose: () => void }) {
  const [form, setForm] = useState({
    name: admin?.name ?? "",
    username: admin?.username ?? "",
    role: admin?.role ?? ("staff" as AdminRole),
    active: admin?.active ?? true,
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();

  const submit = () =>
    run(async () => {
      setError(null);
      if (!form.name.trim()) return setError("Нэрээ оруулна уу.");
      if (!/^[a-zA-Z0-9._-]{3,50}$/.test(form.username.trim())) return setError("Нэвтрэх нэр 3–50 тэмдэгт, зөвхөн латин үсэг, тоо, цэг, зураас байна.");
      if ((!admin || form.password) && (form.password.length < 8 || form.password.length > 72)) return setError("Нууц үг 8–72 тэмдэгт байна.");
      const body: Record<string, unknown> = { name: form.name.trim(), username: form.username.trim() };
      if (!self) Object.assign(body, { role: form.role, active: form.active });
      if (form.password) body.password = form.password;
      try {
        await api(admin ? `/admins/${admin.id}` : "/admins", { method: admin ? "PUT" : "POST", body });
        invalidate();
        toast(admin ? "Админы мэдээлэл хадгалагдлаа." : "Админ нэмэгдлээ.");
        onClose();
      } catch (e) {
        setError(errorText(e));
      }
    });

  return (
    <Modal
      title={admin ? "Админ засах" : "Шинэ админ"}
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
        <div className="field">
          <label htmlFor="a-name">Нэр</label>
          <input id="a-name" value={form.name} maxLength={255} onChange={(e) => setForm({ ...form, name: e.target.value })} data-autofocus />
        </div>
        <div className="field">
          <label htmlFor="a-username">Нэвтрэх нэр</label>
          <input id="a-username" value={form.username} maxLength={50} autoComplete="off" onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="a-role">Эрх</label>
          <select id="a-role" value={form.role} disabled={self} onChange={(e) => setForm({ ...form, role: e.target.value as AdminRole })}>
            <option value="staff">{ROLE_LABELS.staff}</option>
            <option value="superadmin">{ROLE_LABELS.superadmin}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="a-password">{admin ? "Шинэ нууц үг (хоосон бол өөрчлөхгүй)" : "Нууц үг (8–72 тэмдэгт)"}</label>
          <input id="a-password" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={form.active} disabled={self} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Идэвхтэй (хаавал тэр даруй системээс гарна)
      </label>
      {self && <p className="note">Өөрийн эрх, идэвхийг өөрчлөх боломжгүй.</p>}
      <FormError message={error} />
    </Modal>
  );
}
