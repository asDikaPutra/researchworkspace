import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
export const metadata: Metadata = {
  title: "Risetku · Ruang kerja penelitian",
  description:
    "Kelola topik, pustaka, rancangan dan naskah penelitianmu dalam satu proyek.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
