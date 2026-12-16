"use client";

import { ImageOff, Upload } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { imageSrc } from "@/lib/format";

export type ImageChoice =
  | { type: "keep" }
  | { type: "preset"; preset: string }
  | { type: "file"; file: File; url: string }
  | { type: "invalid"; message: string }
  | { type: "none" };

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX = 5 * 1024 * 1024;

// Preview of what will be saved: the chosen file, a preset banner, nothing, or the current image.
export function ImageField({ current, presets, value, onChange, disabled }: { current: string; presets: string[]; value: ImageChoice; onChange: (v: ImageChoice) => void; disabled?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const lastUrl = useRef<string | null>(null);

  // Free the previous file preview when it is replaced or the form closes
  useEffect(() => {
    const url = value.type === "file" ? value.url : null;
    if (lastUrl.current && lastUrl.current !== url) URL.revokeObjectURL(lastUrl.current);
    lastUrl.current = url;
  }, [value]);
  useEffect(() => () => {
    if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
  }, []);

  const shown = value.type === "file" ? value.url : value.type === "preset" ? imageSrc(value.preset) : value.type === "none" ? "" : imageSrc(current);
  const selectedPreset = value.type === "preset" ? value.preset : value.type === "keep" ? current : "";

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!TYPES.includes(file.type)) return onChange({ type: "invalid", message: "Зөвхөн JPG, PNG, WEBP зураг оруулна." });
    if (file.size > MAX) return onChange({ type: "invalid", message: "Зургийн хэмжээ 5MB-аас хэтрэхгүй." });
    onChange({ type: "file", file, url: URL.createObjectURL(file) });
  }

  return (
    <fieldset className="field image-field" disabled={disabled}>
      <legend>Зураг</legend>
      <div className="image-row">
        <div className="image-preview">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- local file preview (blob:) and API uploads
            <img src={shown} alt="Зургийн урьдчилсан харагдац" />
          ) : (
            <span>
              <ImageOff size={20} aria-hidden />
              Зураггүй
            </span>
          )}
        </div>
        <div className="image-actions">
          <input ref={fileRef} id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} />
          <label htmlFor={id} className="btn sm soft file-btn">
            <Upload size={13} aria-hidden /> Зураг оруулах
          </label>
          {presets.length > 0 && (
            <div className="presets" role="group" aria-label="Бэлэн зураг">
              {presets.map((p) => (
                <button key={p} type="button" className={`preset${selectedPreset === p ? " on" : ""}`} aria-pressed={selectedPreset === p} onClick={() => onChange({ type: "preset", preset: p })}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- small static thumbnail */}
                  <img src={imageSrc(p)} alt="" />
                  <span>{p}</span>
                </button>
              ))}
            </div>
          )}
          <button type="button" className="btn sm ghost" onClick={() => onChange({ type: "none" })} disabled={!shown}>
            <ImageOff size={13} aria-hidden /> Зураг хасах
          </button>
          <p className="hint">
            JPG, PNG, WEBP · 5MB хүртэл.
            {value.type === "file" && ` Сонгосон: ${value.file.name}`}
          </p>
          {value.type === "invalid" && (
            <p className="hint warn" role="alert">
              {value.message}
            </p>
          )}
        </div>
      </div>
    </fieldset>
  );
}
