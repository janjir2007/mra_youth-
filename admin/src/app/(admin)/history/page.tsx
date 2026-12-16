import type { Metadata } from "next";
import { HistoryPage } from "./history";

export const metadata: Metadata = { title: "МЗЗХ түүх" };
export default function Page() {
  return <HistoryPage />;
}
