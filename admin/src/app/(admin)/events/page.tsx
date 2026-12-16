import type { Metadata } from "next";
import { ActivitiesPage } from "@/components/activities/activities-page";
import { KINDS } from "@/lib/kinds";

export const metadata: Metadata = { title: KINDS.event.label };
export default function Page() {
  return <ActivitiesPage kind="event" />;
}
