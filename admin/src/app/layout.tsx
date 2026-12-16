import type { Metadata, Viewport } from "next";
import { Toaster } from "@/lib/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ROAD YOUTH — Admin Studio", template: "%s · ROAD YOUTH Admin" },
  description: "Монголын автозамчин залуучуудын холбооны удирдлагын систем",
  robots: { index: false, follow: false },
  icons: { icon: "/logo.webp" },
};

export const viewport: Viewport = { themeColor: "#112c36", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
