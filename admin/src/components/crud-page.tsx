"use client";

import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useConfirm } from "./confirm";
import { FormError, Modal } from "./modal";
import { PageHeader } from "./page-header";
import { SearchBox } from "./search-box";
import { Badge, DataView, Empty, Pager } from "./states";
import { api, toQuery } from "@/lib/api";
import { errorText, invalidate, useBusy, useFetch, useQueryState } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import type { Page } from "@/lib/types";

type Row = { id: number; published?: boolean } & Record<string, unknown>;

export type CrudField = {
  key: string;
  label: string;
  type?: "text" | "number" | "textarea" | "checkbox";
  required?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
};

export type CrudConfig<T extends Row> = {
  path: string;
  title: string;
  subtitle: string;
  newLabel: string;
  searchPlaceholder: string;
  columns: { label: string; render: (row: T) => React.ReactNode }[];
  fields: CrudField[];
  defaults: Record<string, string | boolean>;
  publishToggle?: boolean;
  name: (row: T) => string;
};

// List, search, paging, create, edit, delete (and publish / hide) for a simple resource
export function CrudPage<T extends Row>({ config }: { config: CrudConfig<T> }) {
  const qs = useQueryState();
  const q = qs.get("q");
  const load = useFetch<Page<T>>(`${config.path}${toQuery({ q, page: qs.page })}`);
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const [toggling, setToggling] = useState<number | null>(null);
  const [confirmDialog, confirm] = useConfirm();

  async function toggle(row: T) {
    if (toggling) return;
    setToggling(row.id);
    try {
      await api(`${config.path}/${row.id}`, { method: "PUT", body: { published: !row.published } });
      invalidate();
      toast(row.published ? "Нуугдлаа." : "Нийтлэгдлээ.");
    } catch (e) {
      toast(errorText(e));
    } finally {
      setToggling(null);
    }
  }

  return (
    <>
      <PageHeader title={config.title} subtitle={config.subtitle} />
      <section className="card panel">
        <div className="headrow">
          <h2>
            {config.title} {load.data && <Badge>{load.data.total}</Badge>}
          </h2>
          <div className="filters">
            <SearchBox label="Хайх" placeholder={config.searchPlaceholder} value={q} onChange={(v) => qs.set({ q: v })} />
            <button type="button" className="btn" onClick={() => setEditing("new")}>
              <Plus size={15} aria-hidden /> {config.newLabel}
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
                      {config.columns.map((c) => (
                        <th key={c.label} scope="col">
                          {c.label}
                        </th>
                      ))}
                      {config.publishToggle && <th scope="col">Төлөв</th>}
                      <th scope="col">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((row) => (
                      <tr key={row.id}>
                        {config.columns.map((c) => (
                          <td key={c.label}>{c.render(row)}</td>
                        ))}
                        {config.publishToggle && <td>{row.published ? <Badge tone="green">Нийтлэгдсэн</Badge> : <Badge>Ноорог</Badge>}</td>}
                        <td>
                          <div className="stack">
                            <button type="button" className="btn sm soft" onClick={() => setEditing(row)}>
                              <Pencil size={13} aria-hidden /> Засах
                            </button>
                            {config.publishToggle && (
                              <button type="button" className="btn sm ghost" disabled={toggling === row.id} onClick={() => toggle(row)}>
                                {row.published ? <EyeOff size={13} aria-hidden /> : <Eye size={13} aria-hidden />} {row.published ? "Нуух" : "Нийтлэх"}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn sm danger"
                              onClick={() =>
                                confirm({
                                  title: "Устгах уу?",
                                  message: (
                                    <>
                                      <b>{config.name(row)}</b> бүр мөсөн устгагдана.
                                    </>
                                  ),
                                  confirmLabel: "Устгах",
                                  danger: true,
                                  action: () => api(`${config.path}/${row.id}`, { method: "DELETE" }),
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
                {!data.items.length && <Empty>{q ? "Хайлтад тохирох зүйл олдсонгүй." : "Жагсаалт хоосон байна."}</Empty>}
              </div>
              <Pager data={data} onPage={(page) => qs.set({ page }, true)} />
            </>
          )}
        </DataView>
      </section>
      {editing && <CrudForm config={config} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {confirmDialog}
    </>
  );
}

function CrudForm<T extends Row>({ config, row, onClose }: { config: CrudConfig<T>; row: T | null; onClose: () => void }) {
  const [form, setForm] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries(config.fields.map((f) => [f.key, row ? (f.type === "checkbox" ? Boolean(row[f.key]) : String(row[f.key] ?? "")) : config.defaults[f.key] ?? ""])),
  );
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();

  const submit = () =>
    run(async () => {
      setError(null);
      const body: Record<string, unknown> = {};
      for (const f of config.fields) {
        const v = form[f.key];
        if (f.type === "checkbox") {
          body[f.key] = Boolean(v);
          continue;
        }
        const text = String(v).trim();
        if (f.required && !text) return setError(`«${f.label}» талбарыг бөглөнө үү.`);
        if (f.type === "number") {
          if (text === "") continue;
          const n = Number(text);
          if (!Number.isInteger(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) {
            return setError(`«${f.label}» ${f.min ?? ""}–${f.max ?? ""} хооронд бүхэл тоо байна.`);
          }
          body[f.key] = n;
        } else body[f.key] = text;
      }
      try {
        await api(row ? `${config.path}/${row.id}` : config.path, { method: row ? "PUT" : "POST", body });
        invalidate();
        toast("Амжилттай хадгалагдлаа.");
        onClose();
      } catch (e) {
        setError(errorText(e));
      }
    });

  const input = (f: CrudField, i: number) => {
    const id = `c-${f.key}`;
    if (f.type === "checkbox") {
      return (
        <label className="check" key={f.key}>
          <input type="checkbox" checked={Boolean(form[f.key])} onChange={(e) => setForm({ ...form, [f.key]: e.target.checked })} /> {f.label}
        </label>
      );
    }
    const common = {
      id,
      value: String(form[f.key]),
      maxLength: f.maxLength,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [f.key]: e.target.value }),
      "data-autofocus": i === 0 ? true : undefined,
    };
    return (
      <div className="field" key={f.key}>
        <label htmlFor={id}>
          {f.label}
          {f.required && <span className="req"> *</span>}
        </label>
        {f.type === "textarea" ? (
          <textarea {...common} />
        ) : (
          <input {...common} type={f.type === "number" ? "number" : "text"} inputMode={f.type === "number" ? "numeric" : undefined} min={f.min} max={f.max} />
        )}
      </div>
    );
  };

  const short = config.fields.filter((f) => !f.type || f.type === "text" || f.type === "number");
  const rest = config.fields.filter((f) => f.type === "textarea" || f.type === "checkbox");
  return (
    <Modal
      title={`${row ? "Засах" : "Шинэ"} · ${config.title}`}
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
      <div className="form-grid">{short.map(input)}</div>
      {rest.map((f, i) => input(f, short.length + i))}
      <FormError message={error} />
    </Modal>
  );
}
