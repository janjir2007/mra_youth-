import type { Metadata } from "next";
import { AdminsPage } from "./admins";

export const metadata: Metadata = { title: "Админууд" };
export default function Page() {
  return <AdminsPage />;
}
