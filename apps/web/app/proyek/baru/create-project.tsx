"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type {
  ProjectDegree,
  ProjectLanguage,
  ProjectStage,
  SessionInfo,
} from "../api";
import {
  ApiError,
  createProject,
  fetchSession,
  isAbortError,
  redirectToLogin,
} from "../api";
import { Art, LineIcon } from "../art";
import { WorkspaceShell } from "../shell";

const VALID_STAGES: ProjectStage[] = [
  "explore",
  "proposal",
  "revision",
  "seminar",
];

export function CreateProject() {
  const [session, setSession] = useState<SessionInfo>();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [degree, setDegree] = useState<ProjectDegree>("S1");
  const [field, setField] = useState("");
  const [language, setLanguage] = useState<ProjectLanguage>("id");
  const [stage, setStage] = useState<ProjectStage>("explore");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const submitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tahap = params.get("tahap") as ProjectStage | null;
    if (tahap && VALID_STAGES.includes(tahap)) {
      setStage(tahap);
    }
    const controller = new AbortController();
    fetchSession(controller.signal)
      .then((s) => setSession(s))
      .catch((err) => {
        if (isAbortError(err)) return;
        if (err instanceof ApiError && err.status === 401) {
          redirectToLogin("/proyek/baru");
          return;
        }
        setError("Tidak dapat memeriksa sesi. Muat ulang halaman.");
      });
    return () => controller.abort();
  }, []);

  function resetKey() {
    submitKeyRef.current = null;
  }

  function validateName(value: string): string {
    if (!/\S/.test(value))
      return "Isi nama kerja proyek minimal satu karakter non-spasi.";
    if (value.length > 140) return "Nama proyek maksimal 140 karakter.";
    return "";
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || busy) return;
    const message = validateName(name);
    if (message) {
      setNameError(message);
      nameInputRef.current?.focus();
      return;
    }
    if (field && !/\S/.test(field)) {
      setError("Bidang ilmu tidak boleh hanya berisi spasi.");
      return;
    }
    setBusy(true);
    setError("");
    if (!submitKeyRef.current) submitKeyRef.current = crypto.randomUUID();
    try {
      const payload = {
        name: name.trim(),
        degree,
        ...(field.trim() ? { field: field.trim() } : {}),
        language,
        stage,
      };
      const created = await createProject(
        session.csrfToken,
        payload,
        submitKeyRef.current,
      );
      window.location.assign(`/proyek/${created.id}/mulai?baru=1`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin("/proyek/baru");
        return;
      }
      if (err instanceof ApiError && err.code === "request_conflict") {
        submitKeyRef.current = null;
      }
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan proyek. Coba lagi.",
      );
      setBusy(false);
    }
  }

  return (
    <WorkspaceShell session={session} pageTitle="Buat proyek" active="baru">
      <div style={{ marginBottom: 20 }}>
        <h1>Buat proyek penelitian</h1>
        <p style={{ marginTop: 6 }}>
          Mulai dengan nama kerja sementara. Proyek dibuat dalam mode manual dan
          kamu bisa mengatur pedoman pada langkah berikutnya.
        </p>
      </div>

      {error && (
        <div className="ws-hint-box alert" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div className="ws-grid">
        <section className="ws-card">
          <form
            method="post"
            action="/proyek/baru"
            onSubmit={onSubmit}
            aria-labelledby="create-form-heading"
            noValidate
          >
            <h2 id="create-form-heading" style={{ marginBottom: 18 }}>
              Identitas awal proyek
            </h2>

            <div className="ws-field">
              <label htmlFor="project-name">
                Nama kerja proyek <span aria-hidden="true">*</span>
              </label>
              <span id="project-name-hint" className="ws-field-hint">
                Tidak perlu judul final. Maksimal 140 karakter dan dapat kamu
                ubah kapan saja.
              </span>
              <input
                ref={nameInputRef}
                id="project-name"
                name="name"
                type="text"
                className="ws-input"
                required
                maxLength={140}
                placeholder="Contoh: Skripsi Pengaruh Belajar Hibrida"
                aria-invalid={nameError ? "true" : "false"}
                aria-describedby={
                  nameError
                    ? "project-name-hint project-name-error"
                    : "project-name-hint"
                }
                enterKeyHint="next"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  resetKey();
                  if (nameError && !validateName(e.target.value))
                    setNameError("");
                }}
                onBlur={() => setNameError(validateName(name))}
              />
              {nameError && (
                <span id="project-name-error" className="ws-field-error">
                  {nameError}
                </span>
              )}
            </div>

            <fieldset className="ws-fieldset">
              <legend>
                Jenjang penelitian <span aria-hidden="true">*</span>
              </legend>
              <div className="ws-option-grid">
                {(
                  [
                    [
                      "S1",
                      "S1 · Skripsi",
                      "Fokus kelayakan topik, klaim & bukti",
                    ],
                    [
                      "S2",
                      "S2 · Tesis",
                      "Fokus kontribusi, populasi & revisi metode",
                    ],
                  ] as const
                ).map(([value, title, desc]) => (
                  <label key={value} className="ws-option">
                    <input
                      type="radio"
                      name="degree"
                      value={value}
                      checked={degree === value}
                      onChange={() => {
                        setDegree(value);
                        resetKey();
                      }}
                    />
                    <span>
                      <strong>{title}</strong>
                      <small>{desc}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="ws-field">
              <label htmlFor="project-field">Bidang ilmu (opsional)</label>
              <span id="project-field-hint" className="ws-field-hint">
                Membantu pencarian saat proyekmu bertambah. Maksimal 120
                karakter.
              </span>
              <input
                id="project-field"
                name="field"
                type="text"
                className="ws-input"
                maxLength={120}
                placeholder="Contoh: Psikologi, Manajemen, Informatika"
                aria-describedby="project-field-hint"
                enterKeyHint="next"
                value={field}
                onChange={(e) => {
                  setField(e.target.value);
                  resetKey();
                }}
              />
            </div>

            <fieldset className="ws-fieldset">
              <legend>
                Bahasa naskah <span aria-hidden="true">*</span>
              </legend>
              <div className="ws-option-grid">
                {(
                  [
                    [
                      "id",
                      "Bahasa Indonesia",
                      "Naskah & catatan berbahasa Indonesia",
                    ],
                    ["en", "English", "Manuscript & notes in English"],
                  ] as const
                ).map(([value, title, desc]) => (
                  <label key={value} className="ws-option">
                    <input
                      type="radio"
                      name="language"
                      value={value}
                      checked={language === value}
                      onChange={() => {
                        setLanguage(value);
                        resetKey();
                      }}
                    />
                    <span>
                      <strong>{title}</strong>
                      <small>{desc}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="ws-fieldset">
              <legend>
                Tahap saat ini <span aria-hidden="true">*</span>
              </legend>
              <div className="ws-option-grid">
                {(
                  [
                    ["explore", "Eksplorasi", "Memetakan topik dan pertanyaan"],
                    ["proposal", "Proposal", "Menyusun pendahuluan & metode"],
                    ["revision", "Revisi", "Menindaklanjuti catatan bimbingan"],
                    ["seminar", "Seminar", "Memeriksa kesiapan sidang"],
                  ] as const
                ).map(([value, title, desc]) => (
                  <label key={value} className="ws-option">
                    <input
                      type="radio"
                      name="stage"
                      value={value}
                      checked={stage === value}
                      onChange={() => {
                        setStage(value);
                        resetKey();
                      }}
                    />
                    <span>
                      <strong>{title}</strong>
                      <small>{desc}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="ws-actions">
              <button
                type="submit"
                className="ws-primary"
                disabled={busy || !session}
              >
                {busy ? "Menyimpan…" : "Simpan & lanjut ke persiapan"}
                <LineIcon name="arrowRight" size={16} />
              </button>
              <a href="/proyek" className="ws-outline">
                Batal
              </a>
            </div>
          </form>
        </section>

        <div className="ws-stack">
          <section className="ws-card" aria-labelledby="steps-heading">
            <h2 id="steps-heading">Langkah persiapan</h2>
            <ul className="ws-rail">
              <li>
                <span className="ws-stage-icon" aria-hidden="true">
                  <Art name="compass" size={28} />
                </span>
                <div className="ws-stage-row current">
                  <div>
                    <b>1. Profil proyek</b>
                    <small>Nama kerja, jenjang &amp; tahap</small>
                  </div>
                  <span className="ws-pill">Aktif</span>
                </div>
              </li>
              <li>
                <span className="ws-stage-icon" aria-hidden="true">
                  <Art name="plan" size={28} />
                </span>
                <div className="ws-stage-row">
                  <div>
                    <b>2. Pedoman &amp; mode</b>
                    <small>Konfirmasi aturan kampus</small>
                  </div>
                </div>
              </li>
              <li>
                <span className="ws-stage-icon" aria-hidden="true">
                  <Art name="bulb" size={28} />
                </span>
                <div className="ws-stage-row">
                  <div>
                    <b>3. Ikhtisar proyek</b>
                    <small>Pantau tahap &amp; kebijakan</small>
                  </div>
                </div>
              </li>
            </ul>
          </section>

          <div className="ws-hint-box" style={{ marginBottom: 0 }}>
            <span>
              <strong>Mode awal selalu manual.</strong> Risetku tidak
              menghubungi penyedia AI sampai kamu mengonfirmasi pedoman dan
              memiliki periode kuota aktif.
            </span>
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
