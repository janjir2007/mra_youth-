"use client";

import { createContext, useContext } from "react";
import { readLocal, useLocal, writeLocal } from "./storage";
import type { Admin } from "./types";

const KEY = "road-youth-admin-token";
const EXPIRED = "road-youth-admin-expired";

export const getToken = () => readLocal(KEY);
export const setToken = (token: string) => writeLocal(KEY, token);
export const useToken = () => useLocal(KEY);

// expired: the API refused the token (401), so the login page explains why.
export function clearToken(expired = false) {
  try {
    if (expired) sessionStorage.setItem(EXPIRED, "1");
  } catch {
    // ignore
  }
  writeLocal(KEY, null);
}

export function takeExpired(): boolean {
  try {
    const value = sessionStorage.getItem(EXPIRED) === "1";
    sessionStorage.removeItem(EXPIRED);
    return value;
  } catch {
    return false;
  }
}

export const AdminContext = createContext<Admin | null>(null);
export function useAdmin(): Admin {
  const admin = useContext(AdminContext);
  if (!admin) throw new Error("AdminContext missing");
  return admin;
}
