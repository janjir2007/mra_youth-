"use client";

import { useEffect, useRef, useState } from "react";
import { FormError, Modal } from "@/components/modal";
import { api } from "@/lib/api";
import { errorText, invalidate, useBusy } from "@/lib/hooks";
import { KINDS, type FieldKey } from "@/lib/kinds";
import { toast } from "@/lib/toast";
import type { Activity, Kind } from "@/lib/types";
import { ImageField, type ImageChoice } from "./image-field";

type Text = Record<"title" | "category" | "host" | "company" | "date" | "deadline" | "time" | "days" | "place" | "capacity" | "description" | "topics" | "teamSize", string>;

function initialText(a?: Activity): Text {
  return {
    title: a?.title ?? "",
    category: a?.category ?? "",
    host: a?.host ?? "",
    company: a?.company ?? "",
    date: a?.date ?? "",
    deadline: a?.deadline ?? "",
    time: a?.time ?? "",
    days: a?.days ? String(a.days) : "",
    place: a?.place ?? "",
    capacity: a ? String(a.capacity) : "",
    description: a?.description ?? "",
    topics: a?.topics.join("\n") ?? "",
    teamSize: a?.teamSize ? String(a.teamSize) : "5",
  };
}

const INPUT: Partial<Record<FieldKey, { type: string; inputMode?: "numeric" }>> = {
  date: { type: "date" },
  deadline: { type: "date" },
  time: { type: "time" },
  days: { type: "number", inputMode: "numeric" },
  capacity: { type: "number", inputMode: "numeric" },
};
const REQUIRED: FieldKey[] = ["title", "date", "capacity"];
const isInt = (v: string) => /^\d+$/.test(v.trim());

export function ActivityForm({ kind, initial, onClose }: { kind: Kind; initial?: Activity; onClose: () => void }) {
  const cfg = KINDS[kind];
  const has = (k: FieldKey) => cfg.fields.some((f) => f.key === k);
  // After a create, the activity exists even if its image upload fails
  const [saved, setSaved] = useState<Activity | undefined>(initial);
  const [text, setText] = useState<Text>(() => initialText(initial));
  const [published, setPublished] = useState(initial?.published ?? true);
  const [team, setTeam] = useState(Boolean(initial?.teamSize));
  const [image, setImage] = useState<ImageChoice>({ type: "keep" });
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();
  const teamLocked = Boolean(saved && saved.usedSeats > 0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) scrollRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  const set = (k: keyof Text) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText((t) => ({ ...t, [k]: e.target.value }));

  function check(): string | null {
    if (!text.title.trim()) return "Нэрээ оруулна уу.";
    if (!text.date) return "Огноогоо оруулна уу.";
    if (!isInt(text.capacity) || Number(text.capacity) < 1) return "Суудлын тоо 1-ээс их бүхэл тоо байна.";
    if (has("days") && text.days && (!isInt(text.days) || Number(text.days) < 1)) return "Хоног 1-ээс их бүхэл тоо байна.";
    if (has("deadline") && text.deadline && text.deadline > text.date) return "Бүртгэл хаагдах өдөр арга хэмжээний огнооноос хойш байж болохгүй.";
    if (has("team") && team && !teamLocked) {
      const n = Number(text.teamSize);
      if (!isInt(text.teamSize) || n < 2 || n > 100) return "Багийн хэмжээ 2–100 хүн байна.";
      if (Number(text.capacity) < n) return "Суудлын тоо багийн хэмжээнээс бага байж болохгүй.";
    }
    if (image.type === "invalid") return image.message;
    return null;
  }

  function body() {
    const b: Record<string, unknown> = { kind, title: text.title.trim(), date: text.date, capacity: Number(text.capacity), published };
    for (const k of ["category", "host", "company", "place", "description"] as const) if (has(k)) b[k] = text[k].trim();
    if (has("time")) b.time = text.time;
    if (has("deadline")) b.deadline = text.deadline || null;
    if (has("days")) b.days = text.days ? Number(text.days) : null;
    if (has("topics")) b.topics = text.topics;
    if (has("team") && !teamLocked) b.teamSize = team ? Number(text.teamSize) : null;
    if (image.type === "preset") b.image = image.preset;
    if (image.type === "none") b.image = "";
    return b;
  }

  const submit = () =>
    run(async () => {
      setError(null);
      const problem = check();
      if (problem) return setError(problem);
      let current = saved;
      try {
        current = saved
          ? await api<Activity>(`/activities/${saved.id}`, { method: "PUT", body: body() })
          : await api<Activity>("/activities", { method: "POST", body: body() });
        setSaved(current);
      } catch (e) {
        return setError(errorText(e));
      }
      if (image.type === "file") {
        try {
          const form = new FormData();
          form.append("image", image.file);
          current = await api<Activity>(`/activities/${current.id}/image`, { method: "POST", body: form });
          setSaved(current);
        } catch (e) {
          invalidate();
          return setError(`${initial ? "Өөрчлөлт" : "Шинэ мэдээлэл"} хадгалагдсан, гэхдээ зураг оруулж чадсангүй: ${errorText(e)} Өөр зураг сонгоод дахин хадгална уу.`);
        }
      }
      invalidate();
      toast(initial || saved ? "Амжилттай хадгалагдлаа." : `${cfg.one[0].toUpperCase()}${cfg.one.slice(1)} нэмэгдлээ.`);
      onClose();
    });

  const field = (k: FieldKey, label: string) => {
    const t = INPUT[k];
    const req = REQUIRED.includes(k);
    const id = `f-${k}`;
    if (k === "description" || k === "topics") {
      return (
        <div className="field" key={k}>
          <label htmlFor={id}>{label}</label>
          <textarea id={id} value={text[k]} onChange={set(k)} maxLength={k === "description" ? 5000 : 12000} />
        </div>
      );
    }
    return (
      <div className="field" key={k}>
        <label htmlFor={id}>
          {label}
          {req && <span className="req"> *</span>}
        </label>
        <input
          id={id}
          type={t?.type ?? "text"}
          inputMode={t?.inputMode}
          min={t?.type === "number" ? 1 : undefined}
          value={text[k as keyof Text]}
          onChange={set(k as keyof Text)}
          required={req}
          maxLength={t ? undefined : k === "category" ? 100 : 255}
          data-autofocus={k === "title" ? true : undefined}
        />
      </div>
    );
  };

  const simple = cfg.fields.filter((f) => !["description", "topics", "image", "team", "published"].includes(f.key));
  const long = cfg.fields.filter((f) => f.key === "description" || f.key === "topics");
  const teamSize = Number(text.teamSize) || 0;
  const capacity = Number(text.capacity) || 0;

  return (
    <Modal
      title={`${saved ? "Засах" : "Шинэ"} · ${cfg.label}`}
      onClose={onClose}
      busy={busy}
      wide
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
      <div className="form-grid">{simple.map((f) => field(f.key, f.label))}</div>
      {has("team") && (
        <fieldset className="field team-box">
          <legend className="sr-only">Багаар бүртгүүлэх</legend>
          <label className="switch">
            <input type="checkbox" role="switch" checked={team} disabled={teamLocked} onChange={(e) => setTeam(e.target.checked)} />
            <span className="switch-ui" aria-hidden />
            Багаар бүртгүүлэх
          </label>
          {team && (
            <div className="team-size">
              <label htmlFor="f-teamSize">Багийн хэмжээ (ахлагчийг оруулаад)</label>
              <input id="f-teamSize" type="number" inputMode="numeric" min={2} max={100} value={text.teamSize} onChange={set("teamSize")} disabled={teamLocked} />
            </div>
          )}
          <p className="hint">
            {team
              ? `Баг бүр ${teamSize || "…"} суудал эзэлнэ${teamSize >= 2 && capacity ? `: ${capacity} суудалд ${Math.floor(capacity / teamSize)} баг багтана` : ""}. Ахлагч багийн нэр, бүх тоглогчийн нэрийг бүртгүүлнэ.`
              : "Унтраалттай бол гишүүн бүр ганцаараа бүртгүүлж, 1 суудал эзэлнэ."}
          </p>
          {teamLocked && <p className="hint warn">Бүртгэл ирсэн тул багийн тохиргоог өөрчлөх боломжгүй.</p>}
        </fieldset>
      )}
      {long.map((f) => field(f.key, f.label))}
      {has("image") && <ImageField current={saved?.image ?? ""} presets={cfg.presets} value={image} onChange={setImage} disabled={busy} />}
      <label className="check">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Нийтлэх (апп дээр харагдана)
      </label>
      <div ref={scrollRef}>
        <FormError message={error} />
      </div>
    </Modal>
  );
}
