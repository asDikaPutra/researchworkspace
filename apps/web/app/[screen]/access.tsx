"use client";
import { Art } from "../proyek/art";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { components } from "@risetku/contracts";
import { safeNextPath } from "../proyek/api";
import type { Screen } from "./page";

type Session = components["schemas"]["SessionInfo"];
type Config = components["schemas"]["AuthConfig"];
const titles: Record<Screen, string> = {
  masuk: "Selamat datang kembali",
  daftar: "Buat akun Risetku",
  "lupa-password": "Lupa kata sandi?",
  "reset-password": "Atur kata sandi baru",
  verifikasi: "Verifikasi email",
  akun: "Keamanan akun",
};
const captions: Record<Screen, string> = {
  masuk: "Masuk untuk mengakses akun penelitianmu.",
  daftar: "Gunakan email yang bisa kamu akses untuk verifikasi.",
  "lupa-password": "Masukkan email akunmu untuk meminta tautan pemulihan.",
  "reset-password": "Pilih kata sandi yang berbeda dari sebelumnya.",
  verifikasi: "Gunakan tautan dari Risetku atau minta email baru.",
  akun: "Kelola sesi yang sedang aktif.",
};

function Glyph({
  kind,
}: {
  kind: "book" | "email" | "name" | "lock" | "eye" | "hide" | "check";
}) {
  const paths = {
    book: "M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15",
    email: "M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm-2 2 10 7L22 6",
    name: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a8 6 0 0 1 16 0v2",
    lock: "M5 10h14q1 0 1 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 1-2Zm2 0V7a5 5 0 0 1 10 0v3m-5 4v3",
    eye: "M2 12q10-16 20 0-10 16-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
    hide: "M3 3l18 18M9 5q8-2 13 7l-3 4M5 7l-3 5q6 10 14 6",
    check: "M4 12l5 5L20 6",
  };
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={paths[kind]} />
    </svg>
  );
}
function Password({
  confirm = false,
  login = false,
}: {
  confirm?: boolean;
  login?: boolean;
}) {
  const [visible, set] = useState(false);
  const id = confirm ? "confirm" : "password";
  const label = confirm ? "Konfirmasi kata sandi" : "Kata sandi";
  return (
    <div className="field">
      <div className="label">
        <label htmlFor={id}>{label}</label>
        {login && <a href="/lupa-password">Lupa kata sandi?</a>}
      </div>
      <div className="input">
        <Glyph kind="lock" />
        <input
          id={id}
          type={visible ? "text" : "password"}
          name={id}
          autoComplete={login ? "current-password" : "new-password"}
          placeholder={
            login
              ? "Masukkan kata sandi"
              : confirm
                ? "Ketik ulang kata sandi"
                : "Minimal 12 karakter"
          }
          minLength={login ? 1 : 12}
          maxLength={128}
          required
        />
        <button
          type="button"
          className="reveal"
          aria-label={
            (visible ? "Sembunyikan " : "Tampilkan ") + label.toLowerCase()
          }
          onClick={() => set(!visible)}
        >
          <Glyph kind={visible ? "hide" : "eye"} />
        </button>
      </div>
    </div>
  );
}
class AuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
async function request<T>(
  path: string,
  csrf?: string,
  body: Record<string, string> = {},
): Promise<T> {
  const res = await fetch("/api/v1/" + path, {
    cache: "no-store",
    ...(csrf
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new AuthError(
      data?.code ?? "error",
      data?.title ?? "Layanan akun belum tersedia. Coba lagi nanti.",
    );
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

// Use one cookie jar for both local spellings. Never navigate to an
// arbitrary URL supplied by the API, or switch schemes or ports.
function localAlias(expected?: string) {
  if (!expected || location.protocol !== "http:") return;
  const target = new URL(location.href);
  if (target.hostname === "localhost") target.hostname = "127.0.0.1";
  else if (target.hostname === "127.0.0.1") target.hostname = "localhost";
  else return;
  if (target.origin === expected) return target;
}

export function Access({ screen }: { screen: Screen }) {
  const login = screen === "masuk",
    signup = screen === "daftar",
    account = screen === "akun",
    verify = screen === "verifikasi",
    reset = screen === "reset-password";
  const [config, setConfig] = useState<Config>();
  const [session, setSession] = useState<Session>();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [canResend, setCanResend] = useState(false);
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState("");
  const [nextPath, setNextPath] = useState<string | null>(null);
  const active = useRef(false);
  const linkToken = useRef("");
  useEffect(() => {
    let alive = true;
    const hashToken = new URLSearchParams(location.hash.slice(1)).get("token");
    if (hashToken && (verify || reset)) {
      linkToken.current = hashToken;
      setToken(hashToken);
      history.replaceState(null, "", location.pathname);
    }
    if (login) {
      const query = new URLSearchParams(location.search);
      setNextPath(safeNextPath(query.get("next")));
      if (query.has("google"))
        setError("Login Google tidak selesai. Coba lagi atau gunakan email.");
      if (query.has("keluar")) setNotice("Kamu sudah keluar.");
      if (query.has("sesi"))
        setNotice("Sesi berakhir. Masuk kembali untuk melanjutkan.");
      if (query.has("pulih"))
        setNotice("Kata sandi diperbarui. Masuk dengan kata sandi baru.");
      if (query.has("aktif"))
        setNotice("Email berhasil diverifikasi. Silakan masuk.");
    }
    function fail(e: unknown) {
      if (!alive) return;
      if (e instanceof AuthError && e.code === "unauthenticated") {
        location.replace("/masuk");
        return;
      }
      setError("Layanan akun belum tersedia. Muat ulang untuk mencoba lagi.");
    }
    const load = () =>
      request<Session>("session")
        .then((s) => {
          if (alive) setSession(s);
        })
        .catch(fail);
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    if (account) {
      void load();
      window.addEventListener("pageshow", refresh);
      document.addEventListener("visibilitychange", refresh);
    } else {
      request<Config>("auth/config")
        .then((c) => {
          if (!alive) return;
          const target = localAlias(c.localOrigin);
          if (target) {
            // Verification and reset tokens must stay out of HTTP requests.
            if (linkToken.current)
              target.hash = new URLSearchParams({
                token: linkToken.current,
              }).toString();
            location.replace(target.href);
            return;
          }
          setConfig(c);
        })
        .catch(fail);
    }
    return () => {
      alive = false;
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [account, login, reset, verify]);

  async function submit(action: string, body: Record<string, string> = {}) {
    const csrf = session?.csrfToken ?? config?.csrfToken;
    if (active.current || !csrf) return;
    active.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setCanResend(false);
    try {
      const result = await request<{ url: string }>(
        account ? action : "auth/" + action,
        csrf,
        body,
      );
      if (account) return location.replace("/masuk?keluar=1");
      if (action === "google") return location.assign(result.url);
      if (action === "login") return location.replace(nextPath ?? "/beranda");
      if (action === "verify-email") return location.replace("/masuk?aktif=1");
      if (action === "reset-password")
        return location.replace("/masuk?pulih=1");
      setSent(
        action === "forgot-password"
          ? "Jika alamat ini terdaftar, tautan pemulihan akan dikirim. Tautan berlaku 15 menit."
          : "Jika alamat ini masih perlu diverifikasi, tautan akan dikirim. Tautan berlaku satu jam.",
      );
    } catch (e) {
      if (account && e instanceof AuthError && e.code === "unauthenticated")
        return location.replace("/masuk");
      setError(
        e instanceof AuthError ? e.message : "Koneksi terputus. Coba lagi.",
      );
      setCanResend(
        e instanceof AuthError && e.code === "verification_required",
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const password = String(fields.get("password"));
    if ((signup || reset) && password !== fields.get("confirm")) {
      setError("Konfirmasi kata sandi belum sama.");
      return;
    }
    if (login) return void submit("login", { email, password });
    if (signup)
      return void submit("register", {
        email,
        password,
        name: String(fields.get("name")),
      });
    if (reset)
      return void submit("reset-password", { token, newPassword: password });
    if (verify && token) return void submit("verify-email", { token });
    void submit(verify ? "resend-verification" : "forgot-password", { email });
  }
  const label = login
    ? "Masuk"
    : signup
      ? "Buat akun"
      : reset
        ? "Simpan kata sandi"
        : verify && token
          ? "Verifikasi email"
          : verify
            ? "Kirim ulang tautan"
            : "Kirim tautan pemulihan";
  const disabled = busy || !config;
  return (
    <div className="access">
      <header>
        <div className="bar wrap">
          <a href="/" aria-label="Risetku beranda">
            <strong>
              <Art name="logo" size={34} />
              Risetku
            </strong>
          </a>
          <a href={account ? "/beranda" : "/"}>
            Beranda <span aria-hidden="true">→</span>
          </a>
        </div>
      </header>
      <main>
        <aside>
          <div className="backdrop" />
          <div className="penguin" aria-hidden="true" />
          <div className="message">
            <span>SKRIPSI &amp; TESIS</span>
            <h2>
              Selangkah lebih dekat
              <br />
              ke proposalmu.
            </h2>
            <p>
              Mulai dari satu pertanyaan. Pelajari bukti dan catat alasan di
              balik setiap keputusan.
            </p>
          </div>
        </aside>
        <section className="panel">
          {sent && (
            <div className="done">
              <Glyph kind="check" />
            </div>
          )}
          <h1>{sent ? "Periksa kotak masuk" : titles[screen]}</h1>
          <p className="introtext">
            {sent ||
              (verify && token
                ? "Konfirmasi bahwa alamat email ini milikmu."
                : captions[screen])}
          </p>
          {notice && (
            <div role="status" className="notice">
              {notice}
            </div>
          )}
          {error && (
            <div className="issue" role="alert">
              {error}
            </div>
          )}
          {error && token && (
            <a
              className="secondary"
              href={verify ? "/verifikasi" : "/lupa-password"}
            >
              Minta tautan baru
            </a>
          )}
          {canResend && (
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => void submit("resend-verification", { email })}
            >
              Kirim ulang verifikasi
            </button>
          )}
          {account ? (
            session ? (
              <div className="account">
                <div className="person">
                  <span>{session.name.charAt(0).toUpperCase()}</span>
                  <div>
                    <h3>{session.name}</h3>
                    <p>{session.email}</p>
                  </div>
                </div>
                <div className="verified">
                  <Glyph kind="check" />
                  Email terverifikasi
                </div>
                <p>
                  Sesi ini berakhir pada{" "}
                  {new Date(session.expiresAt).toLocaleString("id-ID", {
                    dateStyle: "long",
                    timeStyle: "short",
                  })}
                  .
                </p>
                <a className="projects-link" href="/beranda">
                  Buka beranda <span aria-hidden="true">→</span>
                </a>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void submit("logout")}
                >
                  Keluar dari perangkat ini
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => void submit("logout-all")}
                >
                  Keluar dari semua perangkat
                </button>
              </div>
            ) : (
              !error && <p role="status">Memeriksa sesi…</p>
            )
          ) : sent ? (
            <a className="primary" href="/masuk">
              Kembali ke halaman masuk
            </a>
          ) : (
            <>
              {(login || signup) && (
                <>
                  {config?.googleEnabled && (
                    <>
                      <button
                        type="button"
                        className="secondary"
                        disabled={disabled}
                        onClick={() => void submit("google")}
                      >
                        <span className="google">G</span>Lanjutkan dengan Google
                      </button>
                      <div className="or">atau gunakan email</div>
                    </>
                  )}
                </>
              )}
              {reset && !token ? (
                <a className="secondary" href="/lupa-password">
                  Minta tautan baru
                </a>
              ) : (
                <form method="post" onSubmit={onSubmit}>
                  {signup && (
                    <div className="field">
                      <label htmlFor="name">Nama lengkap</label>
                      <div className="input">
                        <Glyph kind="name" />
                        <input
                          id="name"
                          name="name"
                          autoComplete="name"
                          placeholder="Nama lengkapmu"
                          maxLength={80}
                          required
                        />
                      </div>
                    </div>
                  )}
                  {!reset && !(verify && token) && (
                    <div className="field">
                      <label htmlFor="email">Email</label>
                      <div className="input">
                        <Glyph kind="email" />
                        <input
                          name="email"
                          id="email"
                          type="email"
                          autoComplete="email"
                          placeholder="nama@contoh.ac.id"
                          required
                          maxLength={254}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                  {(signup || login || reset) && <Password login={login} />}
                  {(signup || reset) && <Password confirm />}
                  <button className="primary" disabled={disabled} type="submit">
                    {busy ? "Memproses…" : label}
                  </button>
                </form>
              )}
              <div className="bottom">
                {login ? (
                  <>
                    Belum punya akun? <a href="/daftar">Daftar sekarang</a>
                  </>
                ) : (
                  <>
                    {signup ? "Sudah punya akun? " : ""}
                    <a href="/masuk">
                      {signup ? "Masuk" : "Kembali ke halaman masuk"}
                    </a>
                  </>
                )}
              </div>
              {login && (
                <div className="resend">
                  <a href="/verifikasi">Kirim ulang email verifikasi</a>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
