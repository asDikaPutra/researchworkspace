import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    const api = [
      "auth/:path*",
      "session",
      "first-project-prompt",
      "logout",
      "logout-all",
      "billing/entitlements",
      "projects",
      "projects/:path*",
    ].map((path) => ({
      source: "/api/v1/" + path,
      destination: "http://127.0.0.1:4100/api/v1/" + path,
    }));
    return [
      ...api,
      ...["live", "ready"].map((name) => ({
        source: "/health/" + name,
        destination: "http://127.0.0.1:4100/health/" + name,
      })),
    ];
  },
  async headers() {
    return [
      "/",
      "/:screen(masuk|daftar|verifikasi|lupa-password|reset-password|akun|beranda)",
      "/proyek/:path*",
    ].map((source) => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        {
          key: "Content-Security-Policy",
          value:
            "frame-ancestors 'none'; form-action 'self'; object-src 'none'; base-uri 'none'",
        },
      ],
    }));
  },
};
export default config;
