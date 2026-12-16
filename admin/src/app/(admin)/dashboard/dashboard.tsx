"use client";

import { ArrowRight, Hourglass, Plus } from "lucide-react";
import Link from "next/link";
import { FlaskConical, GraduationCap, Users } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { Badge, DataView, Empty } from "@/components/states";
import { dateTime } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { KIND_LABELS } from "@/lib/kinds";
import type { Dashboard } from "@/lib/types";

export function DashboardPage() {
  const load = useFetch<Dashboard>("/dashboard");
  return (
    <>
      <PageHeader title="Хянах самбар" subtitle="Одоогийн мэдээлэл, шинэ бүртгэлийн тойм." />
      <div className="intro">
        <span className="kicker" style={{ color: "#ffda7e" }}>
          МЗЗХ · АДМИНЫ УДИРДЛАГА
        </span>
        <h2>Сайн байна уу, админ!</h2>
        <p>Шинэ гишүүдийн хүсэлт, практик workshop, сургалт, Event болон хөнгөлөлтийн мэдээллийг нэг дор удирдаарай.</p>
      </div>
      <DataView load={load}>
        {(d) => (
          <>
            <div className="stats">
              <Stat icon={<Users size={19} />} value={d.totalMembers} label="Нийт гишүүн" />
              <Stat icon={<Hourglass size={19} />} value={d.pendingMembers + d.pendingRegistrations} label="Хүлээгдэж буй хүсэлт" />
              <Stat icon={<FlaskConical size={19} />} value={d.publishedWorkshops} label="Нийтлэгдсэн Workshop" />
              <Stat icon={<GraduationCap size={19} />} value={d.publishedCourses} label="Нийтлэгдсэн сургалт" />
            </div>
            <div className="grid-two">
              <section className="card panel">
                <div className="headrow">
                  <h2>Шинэ гишүүний хүсэлт</h2>
                  <Link className="btn sm soft" href="/members?status=pending">
                    Харах <ArrowRight size={14} aria-hidden />
                  </Link>
                </div>
                {d.newestPendingMembers.length ? (
                  <div className="list">
                    {d.newestPendingMembers.map((m) => (
                      <div className="list-item" key={m.id}>
                        <div>
                          <b>{m.name}</b>
                          <small>
                            {m.phone} · {m.role} · {dateTime(m.createdAt)}
                          </small>
                        </div>
                        <Badge tone="yellow">Хүлээгдэж байна</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>Шинэ хүсэлт алга.</Empty>
                )}
              </section>
              <section className="card panel">
                <div className="headrow">
                  <h2>Шинэ бүртгэл</h2>
                  <Link className="btn sm soft" href="/registrations?status=pending">
                    Харах <ArrowRight size={14} aria-hidden />
                  </Link>
                </div>
                {d.newestPendingRegistrations.length ? (
                  <div className="list">
                    {d.newestPendingRegistrations.map((r) => (
                      <div className="list-item" key={r.id}>
                        <div>
                          <b>{r.member.name}</b>
                          <small>
                            {KIND_LABELS[r.activity.kind]} · {r.activity.title}
                            {r.teamName ? ` · ${r.teamName}` : ""}
                          </small>
                        </div>
                        <Badge tone="yellow">Хүлээгдэж байна</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>Шинэ бүртгэл алга.</Empty>
                )}
              </section>
            </div>
          </>
        )}
      </DataView>
      <section className="card panel">
        <div className="headrow">
          <h2>Түргэн үйлдэл</h2>
        </div>
        <div className="stack">
          <Link className="btn" href="/workshops?new=1">
            <Plus size={15} aria-hidden /> Workshop нэмэх
          </Link>
          <Link className="btn soft" href="/events?new=1">
            <Plus size={15} aria-hidden /> Event нэмэх
          </Link>
          <Link className="btn soft" href="/courses?new=1">
            <Plus size={15} aria-hidden /> Сургалт нэмэх
          </Link>
          <Link className="btn soft" href="/meetings?new=1">
            <Plus size={15} aria-hidden /> Уулзалт нэмэх
          </Link>
          <Link className="btn ghost" href="/members?status=pending">
            Гишүүдийн хүсэлт шийдэх
          </Link>
        </div>
      </section>
    </>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="card stat">
      <i aria-hidden>{icon}</i>
      <b>{value}</b>
      <small>{label}</small>
    </div>
  );
}
