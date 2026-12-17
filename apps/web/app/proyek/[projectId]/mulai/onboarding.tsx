"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type {
  AiMode,
  Entitlements,
  Policy,
  Project,
  SessionInfo,
} from "../../api";
import {
  ApiError,
  MODE_LABELS,
  fetchEntitlements,
  fetchSession,
  getPolicy,
  getProject,
  isAbortError,
  listProjects,
  redirectToLogin,
  setPolicy,
} from "../../api";
import { Art, LineIcon } from "../../art";
import { MentorEntitlementCard, WorkspaceShell } from "../../shell";

export function ProjectOnboarding({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo>();
  const [project, setProject] = useState<Project>();
  const [policy, setPolicyState] = useState<Policy>();
  const [entitlements, setEntitlements] = useState<Entitlements>();
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [aiMode, setAiMode] = useState<AiMode>("manual");
  const [origin, setOrigin] = useState("");
  const [maximumMode, setMaximumMode] = useState<AiMode>("manual");
  const [rules, setRules] = useState("");
  const [confirm, setConfirm] = useState(false);

  const [originError, setOriginError] = useState("");
  const [rulesError, setRulesError] = useState("");
  const [confirmError, setConfirmError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [staleVersion, setStaleVersion] = useState<number>();
  const originRef = useRef<HTMLInputElement>(null);
  const rulesRef = useRef<HTMLTextAreaElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const submitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("baru") === "1") {
      setNotice(
        "Proyek berhasil dibuat dalam mode manual. Konfirmasi pedoman di bawah atau langsung buka ikhtisar.",
      );
      window.history.replaceState(null, "", `/proyek/${projectId}/mulai`);
    }
  }, [projectId]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError("");
    setStaleVersion(undefined);

    async function load() {
      try {
        const s = await fetchSession(controller.signal);
        if (controller.signal.aborted) return;
        setSession(s);
        const [proj, pol, ent, activePage] = await Promise.all([
          getProject(projectId, controller.signal),
          getPolicy(projectId, controller.signal),
          fetchEntitlements(controller.signal),
          listProjects({ archived: false, limit: 50 }, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setProject(proj);
        setPolicyState(pol);
        setEntitlements(ent);
        setAiMode(pol.aiMode);
        if (pol.guideline) {
          setOrigin(pol.guideline.origin);
          setMaximumMode(pol.guideline.maximumMode);
          setRules(pol.guideline.rules);
        }
        const merged = activePage.items.some((item) => item.id === proj.id)
          ? activePage.items
          : [proj, ...activePage.items];
        setAllProjects(merged);
      } catch (err) {
        if (isAbortError(err)) return;
        if (err instanceof ApiError && err.status === 401) {
          redirectToLogin(`/proyek/${projectId}/mulai`);
          return;
        }
        if (
          err instanceof ApiError &&
          (err.status === 404 || err.status === 422)
        ) {
          setNotFound(true);
          return;
        }
        setError(
          err instanceof ApiError
            ? err.message
            : "Tidak dapat memuat halaman persiapan.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [projectId]);

  function resetKey() {
    submitKeyRef.current = null;
  }

  async function reloadPolicyOnly() {
    setError("");
    setStaleVersion(undefined);
    try {
      const fresh = await getPolicy(projectId);
      setPolicyState(fresh);
      resetKey();
      setNotice(
        `Versi kebijakan terbaru (v${fresh.policyVersion}) dimuat. Isian kamu tetap dipertahankan.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}/mulai`);
        return;
      }
      setError("Gagal memuat versi kebijakan terbaru.");
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || !policy || busy) return;
    setError("");
    setNotice("");
    setStaleVersion(undefined);

    const oErr = !/\S/.test(origin)
      ? "Isi asal pedoman (mis. Pedoman Fakultas atau Arahan Pembimbing)."
      : origin.length > 120
        ? "Asal pedoman maksimal 120 karakter."
        : "";
    const rErr = !/\S/.test(rules)
      ? "Tuliskan ringkasan aturan pemakaian bantuan pada penelitian ini."
      : rules.length > 4000
        ? "Aturan pedoman maksimal 4000 karakter."
        : "";
    const cErr = !confirm
      ? "Centang konfirmasi sebelum menyimpan pedoman."
      : "";

    setOriginError(oErr);
    setRulesError(rErr);
    setConfirmError(cErr);

    if (oErr) {
      originRef.current?.focus();
      return;
    }
    if (rErr) {
      rulesRef.current?.focus();
      return;
    }
    if (cErr) {
      confirmRef.current?.focus();
      return;
    }

    setBusy(true);
    if (!submitKeyRef.current) submitKeyRef.current = crypto.randomUUID();
    try {
      const updated = await setPolicy(
        projectId,
        session.csrfToken,
        {
          baseVersion: policy.policyVersion,
          aiMode,
          confirm: true,
          guideline: {
            origin: origin.trim(),
            maximumMode,
            rules: rules.trim(),
          },
        },
        submitKeyRef.current,
      );
      setPolicyState(updated);
      resetKey();
      router.push(`/proyek/${projectId}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}/mulai`);
        return;
      }
      if (err instanceof ApiError && err.code === "stale_version") {
        setStaleVersion(err.currentVersion);
        resetKey();
      }
      if (err instanceof ApiError && err.code === "request_conflict") {
        resetKey();
      }
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan pedoman. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <WorkspaceShell
      session={session}
      pageTitle="Persiapan & pedoman"
      active="mulai"
      currentProject={project}
      projects={allProjects}
      onSwitchProject={(targetId) => router.push(`/proyek/${targetId}/mulai`)}
    >
      {loading ? (
        <section className="ws-card">
          <p role="status">Memuat persiapan proyek…</p>
        </section>
      ) : notFound ? (
        <section className="ws-card" role="alert">
          <h1 style={{ marginBottom: 8 }}>Proyek tidak dapat diakses.</h1>
          <p style={{ marginBottom: 18 }}>
            Proyek tidak ditemukan atau bukan milik akun ini.
          </p>
          <a href="/proyek" className="ws-primary">
            Kembali ke proyek saya
          </a>
        </section>
      ) : (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 14,
              flexWrap: "wrap",
              marginBottom: 20,
            }}
          >
            <div>
              <h1>Persiapan &amp; pedoman</h1>
              <p style={{ marginTop: 6 }}>
                Catat aturan fakultas atau pembimbing untuk{" "}
                <strong>{project?.name}</strong>. Pedoman institusi
                terverifikasi tidak dapat dilonggarkan.
              </p>
            </div>
            <a href={`/proyek/${projectId}`} className="ws-outline">
              Lewati dulu, tetap Manual
              <LineIcon name="arrowRight" size={16} />
            </a>
          </div>

          {notice && (
            <div className="ws-hint-box" role="status">
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="ws-hint-box alert" role="alert">
              <span>
                {error}
                {staleVersion !== undefined
                  ? ` (Versi kebijakan saat ini: v${staleVersion})`
                  : ""}
              </span>
              {staleVersion !== undefined && (
                <button
                  type="button"
                  className="ws-outline"
                  onClick={() => void reloadPolicyOnly()}
                >
                  Muat versi terbaru
                </button>
              )}
            </div>
          )}

          <div className="ws-grid">
            {project?.archived ? (
              <div className="ws-hint-box warn" role="status">
                <span>
                  Proyek sedang diarsipkan. Pulihkan proyek terlebih dahulu di
                  Pengaturan sebelum mengubah pedoman.
                </span>
                <a
                  href={`/proyek/${projectId}/pengaturan`}
                  className="ws-outline"
                >
                  Buka Pengaturan
                </a>
              </div>
            ) : (
              <section className="ws-card">
                <form
                  method="post"
                  onSubmit={onSubmit}
                  aria-labelledby="onboarding-policy-heading"
                  noValidate
                >
                  <h2
                    id="onboarding-policy-heading"
                    style={{ marginBottom: 18 }}
                  >
                    Konfirmasi pedoman penelitian
                  </h2>

                  <div className="ws-field">
                    <label htmlFor="guideline-origin">
                      Asal pedoman <span aria-hidden="true">*</span>
                    </label>
                    <span id="guideline-origin-hint" className="ws-field-hint">
                      Contoh: Pedoman Skripsi Fakultas, Surat Edaran Prodi, atau
                      Kesepakatan Pembimbing.
                    </span>
                    <input
                      ref={originRef}
                      id="guideline-origin"
                      name="origin"
                      type="text"
                      className="ws-input"
                      required
                      maxLength={120}
                      placeholder="Contoh: Pedoman Fakultas Ilmu Komputer"
                      aria-invalid={originError ? "true" : "false"}
                      aria-describedby={
                        originError
                          ? "guideline-origin-hint guideline-origin-error"
                          : "guideline-origin-hint"
                      }
                      value={origin}
                      onChange={(e) => {
                        setOrigin(e.target.value);
                        resetKey();
                        if (originError && /\S/.test(e.target.value))
                          setOriginError("");
                      }}
                    />
                    {originError && (
                      <span
                        id="guideline-origin-error"
                        className="ws-field-error"
                      >
                        {originError}
                      </span>
                    )}
                  </div>

                  <fieldset className="ws-fieldset">
                    <legend>
                      Batas maksimum menurut pedoman{" "}
                      <span aria-hidden="true">*</span>
                    </legend>
                    <div className="ws-option-grid">
                      {(
                        [
                          [
                            "manual",
                            MODE_LABELS.manual,
                            "Pedoman melarang bantuan AI.",
                          ],
                          [
                            "review",
                            MODE_LABELS.review,
                            "Hanya pertanyaan & tinjauan.",
                          ],
                          [
                            "draft",
                            MODE_LABELS.draft,
                            "Draf terbatas berbasis bukti.",
                          ],
                        ] as const
                      ).map(([value, title, desc]) => (
                        <label key={value} className="ws-option">
                          <input
                            type="radio"
                            name="maximumMode"
                            value={value}
                            checked={maximumMode === value}
                            onChange={() => {
                              setMaximumMode(value);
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
                    <label htmlFor="guideline-rules">
                      Ringkasan aturan pedoman <span aria-hidden="true">*</span>
                    </label>
                    <span id="guideline-rules-hint" className="ws-field-hint">
                      Catat larangan atau syarat pengungkapan pemakaian AI.
                      Maksimal 4000 karakter.
                    </span>
                    <textarea
                      ref={rulesRef}
                      id="guideline-rules"
                      name="rules"
                      className="ws-textarea"
                      required
                      maxLength={4000}
                      placeholder="Contoh: AI hanya boleh digunakan untuk meninjau kejelasan argumen, tidak untuk menulis paragraf akhir."
                      aria-invalid={rulesError ? "true" : "false"}
                      aria-describedby={
                        rulesError
                          ? "guideline-rules-hint guideline-rules-error"
                          : "guideline-rules-hint"
                      }
                      value={rules}
                      onChange={(e) => {
                        setRules(e.target.value);
                        resetKey();
                        if (rulesError && /\S/.test(e.target.value))
                          setRulesError("");
                      }}
                    />
                    {rulesError && (
                      <span
                        id="guideline-rules-error"
                        className="ws-field-error"
                      >
                        {rulesError}
                      </span>
                    )}
                  </div>

                  <fieldset className="ws-fieldset">
                    <legend>
                      Mode pilihan proyek ini <span aria-hidden="true">*</span>
                    </legend>
                    <span
                      className="ws-field-hint"
                      style={{ display: "block", marginBottom: 8 }}
                    >
                      Tidak boleh lebih longgar dari batas pedoman. Tanpa
                      periode paket aktif, mode efektif tetap Manual.
                    </span>
                    <div className="ws-option-grid">
                      {(
                        [
                          [
                            "manual",
                            MODE_LABELS.manual,
                            "Nol panggilan AI, seluruh proses manual.",
                          ],
                          [
                            "review",
                            MODE_LABELS.review,
                            "Siap untuk tinjauan bila paket aktif.",
                          ],
                          [
                            "draft",
                            MODE_LABELS.draft,
                            "Siap untuk draf berbukti bila paket aktif.",
                          ],
                        ] as const
                      ).map(([value, title, desc]) => (
                        <label key={value} className="ws-option">
                          <input
                            type="radio"
                            name="aiMode"
                            value={value}
                            checked={aiMode === value}
                            onChange={() => {
                              setAiMode(value);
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

                  <label className="ws-check-row">
                    <input
                      ref={confirmRef}
                      type="checkbox"
                      name="confirm"
                      checked={confirm}
                      aria-invalid={confirmError ? "true" : "false"}
                      aria-describedby={
                        confirmError ? "confirm-error" : undefined
                      }
                      onChange={(e) => {
                        setConfirm(e.target.checked);
                        resetKey();
                        if (confirmError && e.target.checked)
                          setConfirmError("");
                      }}
                    />
                    <span>
                      Saya mengonfirmasi bahwa pedoman dan batas bantuan di atas
                      sesuai dengan aturan pembimbing atau institusi saya.
                    </span>
                  </label>
                  {confirmError && (
                    <p
                      id="confirm-error"
                      className="ws-field-error"
                      style={{ marginTop: -10, marginBottom: 14 }}
                    >
                      {confirmError}
                    </p>
                  )}

                  <div className="ws-actions">
                    <button
                      type="submit"
                      className="ws-primary"
                      disabled={busy || !policy}
                    >
                      {busy ? "Menyimpan…" : "Simpan pedoman & buka ikhtisar"}
                      <LineIcon name="arrowRight" size={16} />
                    </button>
                    <a href={`/proyek/${projectId}`} className="ws-outline">
                      Batal
                    </a>
                  </div>
                </form>
              </section>
            )}

            <div className="ws-stack">
              <section className="ws-card" aria-labelledby="onb-steps-heading">
                <h2 id="onb-steps-heading">Tahap persiapan</h2>
                <ul className="ws-rail">
                  <li className="done">
                    <span className="ws-stage-icon" aria-hidden="true">
                      <Art name="compass" size={28} />
                      <span className="ws-stage-check">
                        <LineIcon name="check" size={12} />
                      </span>
                    </span>
                    <div className="ws-stage-row">
                      <div>
                        <b>1. Profil proyek</b>
                        <small>{project?.name}</small>
                      </div>
                      <span className="ws-pill gray">Selesai</span>
                    </div>
                  </li>
                  <li>
                    <span className="ws-stage-icon" aria-hidden="true">
                      <Art name="plan" size={28} />
                    </span>
                    <div className="ws-stage-row current">
                      <div>
                        <b>2. Pedoman &amp; mode</b>
                        <small>Konfirmasi aturan kampus</small>
                      </div>
                      <span className="ws-pill">Aktif</span>
                    </div>
                  </li>
                  <li>
                    <span className="ws-stage-icon" aria-hidden="true">
                      <Art name="bulb" size={28} />
                    </span>
                    <a href={`/proyek/${projectId}`} className="ws-stage-row">
                      <div>
                        <b>3. Ikhtisar proyek</b>
                        <small>Mulai bekerja</small>
                      </div>
                      <LineIcon name="chevronRight" size={18} />
                    </a>
                  </li>
                </ul>
              </section>

              {entitlements && (
                <MentorEntitlementCard
                  entitlements={entitlements}
                  policyMode={policy?.aiMode}
                  effectiveMode={policy?.effectiveMode}
                />
              )}
            </div>
          </div>
        </>
      )}
    </WorkspaceShell>
  );
}
