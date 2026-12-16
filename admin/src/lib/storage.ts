"use client";

import { useSyncExternalStore } from "react";

// localStorage as a React store: every component and tab sees the same value.
const listeners = new Set<() => void>();

export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode: nothing is saved, the session ends with the tab.
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

export const useLocal = (key: string) => useSyncExternalStore(subscribe, () => readLocal(key), () => null);
