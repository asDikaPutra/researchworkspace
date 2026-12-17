import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createTransport } from "nodemailer";
import type { PoolConfig } from "pg";

export type Letter = { to: string; purpose: "verify" | "reset"; link: string };
export type AuthConfig = {
  origin: string;
  secret: string;
  database: PoolConfig;
  google?: { clientId: string; clientSecret: string };
  deliver: (letter: Letter) => Promise<void>;
};

function delivery(
  env: NodeJS.ProcessEnv,
  local: boolean,
): AuthConfig["deliver"] {
  if (!env.SMTP_HOST) {
    if (!local) throw Error("SMTP wajib di luar pengembangan lokal.");
    return async (letter) => {
      const dir = ".auth-mail";
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeFile(
        join(dir, Date.now() + "-" + randomBytes(8).toString("hex") + ".json"),
        JSON.stringify(letter, null, 2),
        { flag: "wx", mode: 0o600 },
      );
    };
  }
  const { SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_FROM: from } = env;
  if (!from || !user || !pass) throw Error("Konfigurasi SMTP belum lengkap.");
  const port = Number(env.SMTP_PORT ?? 587);
  const transport = createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user, pass },
    connectionTimeout: 10000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return async ({ to, purpose, link }) => {
    const verify = purpose === "verify";
    const action = verify ? "Verifikasi email" : "Atur ulang kata sandi";
    await transport.sendMail({
      from,
      to,
      subject: action + " · Risetku",
      text: `${action} untuk akun Risetku Anda melalui tautan berikut.\n\n${link}\n\nTautan berlaku ${verify ? 60 : 15} menit. Abaikan email ini jika Anda tidak memintanya.`,
    });
  };
}

export function loadAuthConfig(
  env: NodeJS.ProcessEnv = process.env,
): AuthConfig {
  const origin = env.APP_ORIGIN ?? "http://127.0.0.1:3000";
  const url = new URL(origin);
  const local =
    env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1"].includes(url.hostname);
  if (
    url.origin !== origin ||
    !(url.protocol === "https:" || (local && url.protocol === "http:"))
  )
    throw Error("APP_ORIGIN harus berupa origin HTTPS atau loopback lokal.");
  const secret = env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32 || !env.RISETKU_AUTH_DB_PASSWORD)
    throw Error(
      "Konfigurasi autentikasi belum lengkap. Jalankan npm run setup untuk pengembangan.",
    );
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } =
    env;
  if (Boolean(clientId) !== Boolean(clientSecret))
    throw Error("Kredensial Google belum lengkap.");
  const host = env.RISETKU_DB_HOST ?? "127.0.0.1";
  return {
    origin,
    secret,
    deliver: delivery(env, local),
    google: clientId && clientSecret ? { clientId, clientSecret } : undefined,
    database: {
      host,
      port: Number(env.RISETKU_DB_PORT ?? 55432),
      database: "risetku",
      user: "riset_login",
      password: env.RISETKU_AUTH_DB_PASSWORD,
      ssl: ["localhost", "127.0.0.1"].includes(host)
        ? false
        : { rejectUnauthorized: true },
    },
  };
}
