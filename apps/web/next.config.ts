import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    const api = [
      "auth/:path*",
      "session",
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
      {
        source:
          "/:screen(masuk|daftar|verifikasi|lupa-password|reset-password|akun)",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; form-action 'self'; object-src 'none'; base-uri 'none'",
          },
        ],
      },
      {
        source: "/proyek/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; form-action 'self'; object-src 'none'; base-uri 'none'",
          },
        ],
      },
      {
        source: "/proyek",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; form-action 'self'; object-src 'none'; base-uri 'none'",
          },
        ],
      },
      {
        source: "/lab/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};
export default config;
