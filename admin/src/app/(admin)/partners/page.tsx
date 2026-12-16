import type { Metadata } from "next";
import { PartnersPage } from "./partners";

export const metadata: Metadata = { title: "Discount" };
export default function Page() {
  return <PartnersPage />;
}
