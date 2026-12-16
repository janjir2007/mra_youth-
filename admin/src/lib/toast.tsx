"use client";

import { useSyncExternalStore } from "react";

type Toast = { id: number; text: string };
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export function toast(text: string) {
  current = { id: (current?.id ?? 0) + 1, text };
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    emit();
  }, 3500);
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function Toaster() {
  const t = useSyncExternalStore(subscribe, () => current, () => null);
  return (
    <div className={`toast${t ? " show" : ""}`} role="status" aria-live="polite">
      {t?.text}
    </div>
  );
}
