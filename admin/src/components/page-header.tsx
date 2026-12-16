"use client";

import { RefreshCw } from "lucide-react";
import { invalidate } from "@/lib/hooks";
import { toast } from "@/lib/toast";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle: string; actions?: React.ReactNode }) {
  return (
    <header className="top">
      <div>
        <span className="kicker">ROAD YOUTH · CONTROL CENTER</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="actions">
        {actions}
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            invalidate();
            toast("Мэдээлэл шинэчлэгдлээ.");
          }}
        >
          <RefreshCw size={15} aria-hidden /> Шинэчлэх
        </button>
      </div>
    </header>
  );
}
