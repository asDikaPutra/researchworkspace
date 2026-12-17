import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
export const metadata: Metadata = {
  title: "Risetku · Ruang latihan",
  description:
    "Latihan menilai bukti dan merevisi proposal skripsi atau tesis dengan contoh penelitian.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
