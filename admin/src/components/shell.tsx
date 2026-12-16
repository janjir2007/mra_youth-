"use client";

import { KeyRound, LogOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { api } from "@/lib/api";
import { AdminContext, clearToken, setToken, useToken } from "@/lib/auth";
import { errorText, useBusy, useFetch, useLoad } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import type { Admin, Dashboard } from "@/lib/types";
import {
  BadgePercent, CalendarDays, ClipboardList, FlaskConical, GraduationCap, History, LayoutDashboard, MessagesSquare,
  ShieldCheck, Users,
} from "./icons";
import { FormError, Modal } from "./modal";
import { ErrorState, Loading } from "./states";

const NAV = [
  { href: "/dashboard", label: "Хянах самбар", Icon: LayoutDashboard },
  { href: "/workshops", label: "Workshop Lab", Icon: FlaskConical },
  { href: "/events", label: "Event", Icon: CalendarDays },
  { href: "/courses", label: "Сургалт", Icon: GraduationCap },
  { href: "/meetings", label: "Оюутны уулзалт", Icon: MessagesSquare },
  { href: "/members", label: "Гишүүд", Icon: Users, count: "pendingMembers" as const },
  { href: "/registrations", label: "Бүртгэлүүд", Icon: ClipboardList, count: "pendingRegistrations" as const },
  { href: "/partners", label: "Discount", Icon: BadgePercent },
  { href: "/history", label: "МЗЗХ түүх", Icon: History },
  { href: "/admins", label: "Админууд", Icon: ShieldCheck, superadmin: true },
];

export function Shell({ children }: { children: React.ReactNode }) {
  use(browser("Админы нэвтрэлт браузерт хадгалагдана."));
  const token = useToken();
  const router = useRouter();
  const me = useLoad(token ? `me:${token}` : null, () => api<Admin>("/auth/me"));

  useEffect(() => {
    if (token) return;
    const here = window.location.pathname + window.location.search;
    router.replace(here === "/" || here.startsWith("/login") ? "/login" : `/login?next=${encodeURIComponent(here)}`);
  }, [token, router]);

  if (!token) return <FullScreen><Loading label="Нэвтрэх хуудас руу шилжиж байна…" /></FullScreen>;
  if (me.error && !me.data) return <FullScreen><ErrorState message={me.error} onRetry={me.reload} /></FullScreen>;
  if (!me.data) return <FullScreen><Loading /></FullScreen>;

  return (
    <AdminContext value={me.data}>
      <div className="shell">
        <Sidebar admin={me.data} />
        <main className="main" id="main">
          {children}
        </main>
      </div>
    </AdminContext>
  );
}

export function FullScreen({ children }: { children: React.ReactNode }) {
  return <div className="fullscreen">{children}</div>;
}

function Sidebar({ admin }: { admin: Admin }) {
  const pathname = usePathname();
  // Pending counts for the menu badges; reload after every change
  const counts = useFetch<Dashboard>("/dashboard").data;
  const [pwOpen, setPwOpen] = useState(false);
  // On phones the menu is one scrolling row: keep the current page in view
  useEffect(() => {
    document.querySelector(".nav a.active")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  const logout = () => {
    clearToken();
    toast("Системээс гарлаа.");
  };
  const account = (
    <>
      <button type="button" className="side-btn" onClick={() => setPwOpen(true)} aria-label="Нууц үг солих">
        <KeyRound size={15} aria-hidden /> <span>Нууц үг солих</span>
      </button>
      <button type="button" className="side-btn" onClick={logout} aria-label="Гарах">
        <LogOut size={15} aria-hidden /> <span>Гарах</span>
      </button>
    </>
  );

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">
          <Image src="/logo.webp" alt="Монголын автозамчин залуучуудын холбооны лого" width={45} height={45} priority />
        </div>
        <div>
          <b>ROAD YOUTH</b>
          <small>ADMIN STUDIO</small>
        </div>
        <div className="mobile-account">{account}</div>
      </div>
      <nav className="nav" aria-label="Үндсэн цэс">
        {NAV.filter((n) => !n.superadmin || admin.role === "superadmin").map(({ href, label, Icon, count }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          const n = count && counts ? counts[count] : 0;
          return (
            <Link key={href} href={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <Icon size={18} aria-hidden />
              <span className="nav-label">{label}</span>
              {n > 0 && (
                <span className="nav-count" aria-label={`${n} хүлээгдэж буй`}>
                  {n}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="side-foot">
        <div className="who">
          <b>{admin.name}</b>
          <span>
            {admin.username} · {admin.role === "superadmin" ? "Супер админ" : "Ажилтан"}
          </span>
        </div>
        {account}
        <p>Монголын автозамчин залуучуудын холбоо</p>
      </div>
      {pwOpen && <PasswordModal onClose={() => setPwOpen(false)} />}
    </aside>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", repeat: "" });
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();

  const submit = () =>
    run(async () => {
      setError(null);
      if (!form.currentPassword) return setError("Одоогийн нууц үгээ оруулна уу.");
      if (form.newPassword.length < 8 || form.newPassword.length > 72) return setError("Шинэ нууц үг 8–72 тэмдэгт байна.");
      if (form.newPassword !== form.repeat) return setError("Шинэ нууц үг давталттайгаа таарахгүй байна.");
      try {
        const res = await api<{ message: string; token: string }>("/me/password", {
          method: "PUT",
          body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
        });
        // Other sessions are logged out; this one continues with the new token
        setToken(res.token);
        toast(res.message);
        onClose();
      } catch (e) {
        setError(errorText(e));
      }
    });

  const field = (key: keyof typeof form, label: string, autoComplete: string) => (
    <div className="field">
      <label htmlFor={`pw-${key}`}>{label}</label>
      <input id={`pw-${key}`} type="password" autoComplete={autoComplete} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  return (
    <Modal
      title="Нууц үг солих"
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
      {field("currentPassword", "Одоогийн нууц үг", "current-password")}
      {field("newPassword", "Шинэ нууц үг (8–72 тэмдэгт)", "new-password")}
      {field("repeat", "Шинэ нууц үг давтах", "new-password")}
      <p className="note">Нууц үг солигдсоны дараа бусад төхөөрөмж дээрх нэвтрэлт хаагдана.</p>
      <FormError message={error} />
    </Modal>
  );
}
