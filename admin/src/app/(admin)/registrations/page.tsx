import type { Metadata } from "next";
import { RegistrationsPage } from "./registrations";

export const metadata: Metadata = { title: "Бүртгэлүүд" };
export default function Page() {
  return <RegistrationsPage />;
}
