"use client";

import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, RefreshCw } from "lucide-react";
import type { Page } from "@/lib/types";

export function Loading({ label = "Ачаалж байна…" }: { label?: string }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <span className="spinner" aria-hidden />
      {label}
    </div>
  );
}

export function Empty({ children = "Жагсаалт хоосон байна." }: { children?: React.ReactNode }) {
  return (
    <div className="empty">
      <Inbox size={22} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="state error" role="alert">
      <AlertTriangle size={22} aria-hidden />
      <div>{message}</div>
      <button type="button" className="btn sm soft" onClick={onRetry}>
        <RefreshCw size={14} aria-hidden /> Дахин оролдох
      </button>
    </div>
  );
}

type Loaded<T> = { data?: T; error?: string; loading: boolean; reload: () => void };

// Shows loading, error (with retry) or the content. Old data stays on screen while new data loads.
export function DataView<T>({ load, children }: { load: Loaded<T>; children: (data: T) => React.ReactNode }) {
  if (load.error) return <ErrorState message={load.error} onRetry={load.reload} />;
  if (load.data === undefined) return <Loading />;
  return <>{children(load.data)}</>;
}

export function Pager({ data, onPage }: { data: Page<unknown>; onPage: (page: number) => void }) {
  if (data.total === 0) return null;
  const from = (data.page - 1) * data.limit + 1;
  const to = Math.min(data.total, data.page * data.limit);
  return (
    <nav className="pager" aria-label="Хуудаслалт">
      <span>
        {from}–{to} / нийт {data.total}
      </span>
      <div className="stack">
        <button type="button" className="btn sm ghost" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>
          <ChevronLeft size={14} aria-hidden /> Өмнөх
        </button>
        <span className="pager-page" aria-current="page">
          {data.page} / {Math.max(1, data.pages)}
        </span>
        <button type="button" className="btn sm ghost" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)}>
          Дараах <ChevronRight size={14} aria-hidden />
        </button>
      </div>
    </nav>
  );
}

export function Badge({ tone, children }: { tone?: "green" | "yellow" | "red" | "blue"; children: React.ReactNode }) {
  return <span className={`badge${tone ? ` ${tone}` : ""}`}>{children}</span>;
}
