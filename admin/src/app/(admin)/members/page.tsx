import type { Metadata } from "next";
import { MembersPage } from "./members";

export const metadata: Metadata = { title: "Гишүүд" };
export default function Page() {
  return <MembersPage />;
}
