"use client";

import { LogIn } from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { api, ApiError } from "@/lib/api";
import { setToken, takeExpired, useToken } from "@/lib/auth";
import { useBusy } from "@/lib/hooks";
import type { Admin } from "@/lib/types";

const safeNext = (next: string | null) => (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/dashboard");

export function LoginForm() {
  use(browser("Нэвтрэлт браузерт хадгалагдана."));
  const router = useRouter();
  const params = useSearchParams();
  const token = useToken();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<{ text: string; limited: boolean } | null>(() =>
    takeExpired() ? { text: "Нэвтрэлтийн хугацаа дууссан байна. Дахин нэвтэрнэ үү.", limited: false } : null,
  );
  const { busy, run } = useBusy();
  const next = safeNext(params.get("next"));

  useEffect(() => {
    if (token) router.replace(next);
  }, [token, next, router]);

  const submit = () =>
    run(async () => {
      setError(null);
      if (!username.trim() || !password) {
        setError({ text: "Нэвтрэх нэр, нууц үгээ оруулна уу.", limited: false });
        return;
      }
      try {
        const res = await api<{ token: string; admin: Admin }>("/login", { method: "POST", body: { username: username.trim(), password } });
        setToken(res.token);
      } catch (e) {
        const limited = e instanceof ApiError && e.status === 429;
        setError({ text: e instanceof Error ? e.message : "Алдаа гарлаа.", limited });
        setPassword("");
      }
    });

  return (
    <div className="login">
      <section className="login-side">
        <div className="brand">
          <div className="logo">
            <Image src="/logo.webp" alt="Монголын автозамчин залуучуудын холбооны лого" width={45} height={45} priority />
          </div>
          <div>
            <b>ROAD YOUTH</b>
            <small>ADMIN STUDIO</small>
          </div>
        </div>
        <div className="login-copy">
          <span className="kicker" style={{ color: "#ffda7e" }}>
            МЗЗХ · АДМИНЫ УДИРДЛАГА
          </span>
          <h1>Сайн байна уу, админ!</h1>
          <p>Шинэ гишүүдийн хүсэлт, практик workshop, сургалт, Event болон хөнгөлөлтийн мэдээллийг нэг дор удирдаарай.</p>
        </div>
        <p className="login-foot">Монголын автозамчин залуучуудын холбоо</p>
      </section>
      <section className="login-main">
        <form
          className="card login-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <span className="kicker">ROAD YOUTH · CONTROL CENTER</span>
          <h2>Нэвтрэх</h2>
          <p className="muted">Админы эрхээр нэвтэрнэ үү.</p>
          {error && (
            <div className={error.limited ? "form-error warn" : "form-error"} role="alert">
              {error.limited && <b>Түр хаагдсан. </b>}
              {error.text}
            </div>
          )}
          <div className="field">
            <label htmlFor="username">Нэвтрэх нэр</label>
            <input id="username" name="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
          </div>
          <div className="field">
            <label htmlFor="password">Нууц үг</label>
            <input id="password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn full" disabled={busy}>
            <LogIn size={16} aria-hidden /> {busy ? "Нэвтэрч байна…" : "Нэвтрэх"}
          </button>
        </form>
      </section>
    </div>
  );
}
