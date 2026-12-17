"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type {
  AiMode,
  Entitlements,
  Policy,
  Project,
  ProjectStage,
  SessionInfo,
} from "../../api";
import {
  ApiError,
  MODE_LABELS,
  STAGE_LABELS,
  fetchEntitlements,
  fetchSession,
  formatDateId,
  getPolicy,
  getProject,
  isAbortError,
  listProjects,
  redirectToLogin,
  setPolicy,
  updateProject,
} from "../../api";
import { MentorEntitlementCard, WorkspaceShell } from "../../shell";

export function ProjectSettings({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo>();
  const [project, setProject] = useState<Project>();
  const [policy, setPolicyState] = useState<Policy>();
  const [entitlements, setEntitlements] = useState<Entitlements>();
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Profile form state
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [stage, setStage] = useState<ProjectStage>("explore");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileStaleVersion, setProfileStaleVersion] = useState<number>();
  const profileKeyRef = useRef<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Policy form state
  const [aiMode, setAiMode] = useState<AiMode>("manual");
  const [includeGuideline, setIncludeGuideline] = useState(false);
  const [origin, setOrigin] = useState("");
  const [maximumMode, setMaximumMode] = useState<AiMode>("manual");
  const [rules, setRules] = useState("");
  const [confirmPolicy, setConfirmPolicy] = useState(false);
  const [policyBusy, setPolicyBusy] = useState(false);
  const [policyNotice, setPolicyNotice] = useState("");
  const [policyError, setPolicyError] = useState("");
  const [policyStaleVersion, setPolicyStaleVersion] = useState<number>();
  const policyKeyRef = useRef<string | null>(null);

  // Archive / restore state
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const archiveDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setProfileError("");
    setPolicyError("");
    setArchiveError("");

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
        setName(proj.name);
        setStage(proj.stage);
        setAiMode(pol.aiMode);
        if (pol.guideline) {
          setIncludeGuideline(true);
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
          redirectToLogin(`/proyek/${projectId}/pengaturan`);
          return;
        }
        if (
          err instanceof ApiError &&
          (err.status === 404 || err.status === 422)
        ) {
          setNotFound(true);
          return;
        }
        setProfileError(
          err instanceof ApiError
            ? err.message
            : "Tidak dapat memuat pengaturan proyek.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [projectId]);

  async function reloadProfileVersion() {
    setProfileError("");
    setProfileStaleVersion(undefined);
    try {
      const fresh = await getProject(projectId);
      setProject(fresh);
      profileKeyRef.current = null;
      setProfileNotice(
        `Versi server terbaru (v${fresh.version}) dimuat. Suntingan lokal kamu tetap dipertahankan.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}/pengaturan`);
        return;
      }
      setProfileError("Gagal memuat versi proyek terbaru.");
    }
  }

  async function onProfileSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || !project || profileBusy) return;
    setProfileError("");
    setProfileNotice("");
    setProfileStaleVersion(undefined);
    if (!/\S/.test(name) || name.length > 140) {
      setNameError("Isi nama proyek antara 1 hingga 140 karakter non-spasi.");
      nameRef.current?.focus();
      return;
    }
    setProfileBusy(true);
    if (!profileKeyRef.current) profileKeyRef.current = crypto.randomUUID();
    try {
      const updated = await updateProject(
        project.id,
        session.csrfToken,
        {
          baseVersion: project.version,
          name: name.trim(),
          stage,
          archived: project.archived,
        },
        profileKeyRef.current,
      );
      setProject(updated);
      setName(updated.name);
      setStage(updated.stage);
      profileKeyRef.current = null;
      setProfileNotice(
        `Profil proyek tersimpan sebagai versi v${updated.version}.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}/pengaturan`);
        return;
      }
      if (err instanceof ApiError && err.code === "stale_version") {
        setProfileStaleVersion(err.currentVersion);
        profileKeyRef.current = null;
      }
      if (err instanceof ApiError && err.code === "request_conflict") {
        profileKeyRef.current = null;
      }
      setProfileError(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan profil proyek.",
      );
    } finally {
      setProfileBusy(false);
    }
  }

  async function reloadPolicyVersion() {
    setPolicyError("");
    setPolicyStaleVersion(undefined);
    try {
      const fresh = await getPolicy(projectId);
      setPolicyState(fresh);
      policyKeyRef.current = null;
      setPolicyNotice(
        `Versi kebijakan terbaru (v${fresh.policyVersion}) dimuat. Isian kamu tetap dipertahankan.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}/pengaturan`);
        return;
      }
      setPolicyError("Gagal memuat versi kebijakan terbaru.");
    }
  }

  async function onPolicySubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || !policy || policyBusy) return;
    setPolicyError("");
    setPolicyNotice("");
    setPolicyStaleVersion(undefined);

    if (includeGuideline) {
      if (!/\S/.test(origin) || origin.length > 120) {
        setPolicyError("Asal pedoman wajib diisi (maksimal 120 karakter).");
        return;
      }
      if (!/\S/.test(rules) || rules.length > 4000) {
        setPolicyError("Aturan pedoman wajib diisi (maksimal 4000 karakter).");
        return;
      }
    }
    if (!confirmPolicy) {
      setPolicyError("Centang konfirmasi sebelum memperbarui kebijakan.");
      return;
    }

    setPolicyBusy(true);
    if (!policyKeyRef.current) policyKeyRef.current = crypto.randomUUID();
    try {
      const updatedPolicy = await setPolicy(
        projectId,
        session.csrfToken,
        {
          baseVersion: policy.policyVersion,
          aiMode,
          confirm: true,
          ...(includeGuideline
            ? {
                guideline: {
                  origin: origin.trim(),
                  maximumMode,
                  rules: rules.trim(),
                },
              }
            : {}),
        },
        policyKeyRef.current,
      );
      setPolicyState(updatedPolicy);
      const freshProject = await getProject(projectId);
      setProject(freshProject);
      setConfirmPolicy(false);
      policyKeyRef.current = null;
      setPolicyNotice(
        `Kebijakan diperbarui ke v${updatedPolicy.policyVersion}. Izin efektif: ${MODE_LABELS[updatedPolicy.effectiveMode]}.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}/pengaturan`);
        return;
      }
      if (err instanceof ApiError && err.code === "stale_version") {
        setPolicyStaleVersion(err.currentVersion);
        policyKeyRef.current = null;
      }
      if (err instanceof ApiError && err.code === "request_conflict") {
        policyKeyRef.current = null;
      }
      setPolicyError(
        err instanceof ApiError ? err.message : "Gagal memperbarui kebijakan.",
      );
    } finally {
      setPolicyBusy(false);
    }
  }

  async function executeArchiveToggle(targetArchived: boolean) {
    if (!session || !project || archiveBusy) return;
    setArchiveBusy(true);
    setArchiveError("");
    try {
      const updated = await updateProject(project.id, session.csrfToken, {
        baseVersion: project.version,
        name: project.name,
        stage: project.stage,
        archived: targetArchived,
      });
      if (targetArchived) {
        window.location.assign("/proyek?arsip=1");
        return;
      }
      const freshPolicy = await getPolicy(project.id);
      setProject(updated);
      setPolicyState(freshPolicy);
      setName(updated.name);
      setStage(updated.stage);
      setProfileNotice("Proyek berhasil dipulihkan dan dapat disunting lagi.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}/pengaturan`);
        return;
      }
      setArchiveError(
        err instanceof ApiError
          ? err.message
          : "Gagal memperbarui status arsip proyek.",
      );
    } finally {
      setArchiveBusy(false);
    }
  }

  function onArchiveDialogClose() {
    const dialog = archiveDialogRef.current;
    if (!dialog) return;
    const choice = dialog.returnValue;
    dialog.returnValue = "";
    if (choice === "archive") {
      void executeArchiveToggle(true);
    }
  }

  return (
    <WorkspaceShell
      session={session}
      pageTitle="Pengaturan proyek"
      active="pengaturan"
      currentProject={project}
      projects={allProjects}
      onSwitchProject={(targetId) =>
        router.push(`/proyek/${targetId}/pengaturan`)
      }
    >
      {loading ? (
        <section className="ws-card">
          <p role="status">Memuat pengaturan proyek…</p>
        </section>
      ) : notFound ? (
        <section className="ws-card" role="alert">
          <h1 style={{ marginBottom: 8 }}>Proyek tidak dapat diakses.</h1>
          <p style={{ marginBottom: 18 }}>
            Proyek tidak tersedia atau bukan milik akun yang sedang masuk.
          </p>
          <a href="/proyek" className="ws-primary">
            Kembali ke proyek saya
          </a>
        </section>
      ) : (
        <>
          <div style={{ marginBottom: 20 }}>
            <h1>Pengaturan · {project?.name}</h1>
            <p style={{ marginTop: 6 }}>
              Kelola profil, pedoman bantuan, dan status arsip. Setiap perubahan
              mencatat versi baru secara berurutan.
            </p>
          </div>

          {project?.archived && (
            <div className="ws-hint-box warn" role="status">
              <span>
                Proyek sedang diarsipkan. Pulihkan proyek terlebih dahulu
                sebelum mengubah nama, tahap, atau pedoman.
              </span>
              <button
                type="button"
                className="ws-primary"
                disabled={archiveBusy}
                onClick={() => void executeArchiveToggle(false)}
              >
                {archiveBusy ? "Memulihkan…" : "Pulihkan proyek"}
              </button>
            </div>
          )}

          <div className="ws-grid">
            <div className="ws-stack">
              <section className="ws-card">
                <form
                  method="post"
                  onSubmit={onProfileSubmit}
                  aria-labelledby="profile-settings-heading"
                  noValidate
                >
                  <h2
                    id="profile-settings-heading"
                    style={{ marginBottom: 16 }}
                  >
                    Profil proyek
                  </h2>

                  {profileNotice && (
                    <div className="ws-hint-box" role="status">
                      <span>{profileNotice}</span>
                    </div>
                  )}
                  {profileError && (
                    <div className="ws-hint-box alert" role="alert">
                      <span>
                        {profileError}
                        {profileStaleVersion !== undefined
                          ? ` (Versi terbaru: v${profileStaleVersion})`
                          : ""}
                      </span>
                      {profileStaleVersion !== undefined && (
                        <button
                          type="button"
                          className="ws-outline"
                          onClick={() => void reloadProfileVersion()}
                        >
                          Muat versi terbaru
                        </button>
                      )}
                    </div>
                  )}

                  <div className="ws-field">
                    <label htmlFor="settings-name">
                      Nama proyek <span aria-hidden="true">*</span>
                    </label>
                    <span id="settings-name-hint" className="ws-field-hint">
                      Maksimal 140 karakter. Perubahan menyimpan versi metadata
                      baru.
                    </span>
                    <input
                      ref={nameRef}
                      id="settings-name"
                      name="name"
                      type="text"
                      className="ws-input"
                      required
                      maxLength={140}
                      disabled={project?.archived}
                      aria-invalid={nameError ? "true" : "false"}
                      aria-describedby={
                        nameError
                          ? "settings-name-hint settings-name-error"
                          : "settings-name-hint"
                      }
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        profileKeyRef.current = null;
                        if (nameError && /\S/.test(e.target.value))
                          setNameError("");
                      }}
                    />
                    {nameError && (
                      <span id="settings-name-error" className="ws-field-error">
                        {nameError}
                      </span>
                    )}
                  </div>

                  <fieldset
                    className="ws-fieldset"
                    disabled={project?.archived}
                  >
                    <legend>Tahap penelitian</legend>
                    <div className="ws-option-grid">
                      {(
                        ["explore", "proposal", "revision", "seminar"] as const
                      ).map((value) => (
                        <label key={value} className="ws-option">
                          <input
                            type="radio"
                            name="stage"
                            value={value}
                            checked={stage === value}
                            onChange={() => {
                              setStage(value);
                              profileKeyRef.current = null;
                            }}
                          />
                          <strong>{STAGE_LABELS[value]}</strong>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <button
                    type="submit"
                    className="ws-primary"
                    disabled={profileBusy || project?.archived}
                  >
                    {profileBusy ? "Menyimpan…" : "Simpan profil proyek"}
                  </button>
                </form>
              </section>

              <section className="ws-card">
                <form
                  method="post"
                  onSubmit={onPolicySubmit}
                  aria-labelledby="policy-settings-heading"
                  noValidate
                >
                  <h2 id="policy-settings-heading" style={{ marginBottom: 6 }}>
                    Pedoman &amp; mode bantuan
                  </h2>
                  <p className="ws-small" style={{ marginBottom: 16 }}>
                    {policy?.confirmedAt
                      ? `Terakhir dikonfirmasi pada ${formatDateId(policy.confirmedAt)} (kebijakan v${policy.policyVersion}).`
                      : "Belum ada pedoman terkonfirmasi."}
                  </p>

                  {policyNotice && (
                    <div className="ws-hint-box" role="status">
                      <span>{policyNotice}</span>
                    </div>
                  )}
                  {policyError && (
                    <div className="ws-hint-box alert" role="alert">
                      <span>
                        {policyError}
                        {policyStaleVersion !== undefined
                          ? ` (Versi kebijakan terbaru: v${policyStaleVersion})`
                          : ""}
                      </span>
                      {policyStaleVersion !== undefined && (
                        <button
                          type="button"
                          className="ws-outline"
                          onClick={() => void reloadPolicyVersion()}
                        >
                          Muat versi terbaru
                        </button>
                      )}
                    </div>
                  )}

                  <fieldset
                    className="ws-fieldset"
                    disabled={project?.archived}
                  >
                    <legend>Mode pilihan proyek</legend>
                    <div className="ws-option-grid">
                      {(["manual", "review", "draft"] as const).map((value) => (
                        <label key={value} className="ws-option">
                          <input
                            type="radio"
                            name="aiMode"
                            value={value}
                            checked={aiMode === value}
                            onChange={() => {
                              setAiMode(value);
                              policyKeyRef.current = null;
                            }}
                          />
                          <strong>{MODE_LABELS[value]}</strong>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <label className="ws-check-row">
                    <input
                      type="checkbox"
                      checked={includeGuideline}
                      disabled={project?.archived}
                      onChange={(e) => {
                        setIncludeGuideline(e.target.checked);
                        policyKeyRef.current = null;
                      }}
                    />
                    <span>
                      Perbarui atau tambahkan catatan pedoman fakultas /
                      pembimbing
                    </span>
                  </label>

                  {includeGuideline && (
                    <>
                      <div className="ws-field">
                        <label htmlFor="settings-origin">
                          Asal pedoman <span aria-hidden="true">*</span>
                        </label>
                        <input
                          id="settings-origin"
                          name="origin"
                          type="text"
                          className="ws-input"
                          maxLength={120}
                          disabled={project?.archived}
                          value={origin}
                          onChange={(e) => {
                            setOrigin(e.target.value);
                            policyKeyRef.current = null;
                          }}
                        />
                      </div>

                      <fieldset
                        className="ws-fieldset"
                        disabled={project?.archived}
                      >
                        <legend>Batas maksimum pedoman</legend>
                        <div className="ws-option-grid">
                          {(["manual", "review", "draft"] as const).map(
                            (value) => (
                              <label key={value} className="ws-option">
                                <input
                                  type="radio"
                                  name="maximumMode"
                                  value={value}
                                  checked={maximumMode === value}
                                  onChange={() => {
                                    setMaximumMode(value);
                                    policyKeyRef.current = null;
                                  }}
                                />
                                <strong>{MODE_LABELS[value]}</strong>
                              </label>
                            ),
                          )}
                        </div>
                      </fieldset>

                      <div className="ws-field">
                        <label htmlFor="settings-rules">
                          Ringkasan aturan pedoman{" "}
                          <span aria-hidden="true">*</span>
                        </label>
                        <textarea
                          id="settings-rules"
                          name="rules"
                          className="ws-textarea"
                          maxLength={4000}
                          disabled={project?.archived}
                          value={rules}
                          onChange={(e) => {
                            setRules(e.target.value);
                            policyKeyRef.current = null;
                          }}
                        />
                      </div>
                    </>
                  )}

                  <label className="ws-check-row">
                    <input
                      type="checkbox"
                      checked={confirmPolicy}
                      disabled={project?.archived}
                      onChange={(e) => {
                        setConfirmPolicy(e.target.checked);
                        policyKeyRef.current = null;
                      }}
                    />
                    <span>
                      Saya mengonfirmasi perubahan mode bantuan dan pedoman ini.
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="ws-primary"
                    disabled={policyBusy || project?.archived}
                  >
                    {policyBusy ? "Menyimpan…" : "Simpan kebijakan proyek"}
                  </button>
                </form>
              </section>

              <section
                className="ws-card"
                aria-labelledby="archive-settings-heading"
              >
                <h2 id="archive-settings-heading" style={{ marginBottom: 8 }}>
                  Arsip proyek
                </h2>
                <p style={{ marginBottom: 16 }}>
                  {project?.archived
                    ? "Proyek ini sedang berada di arsip. Pulihkan untuk mengaktifkan kembali suntingan dan pedoman."
                    : "Mengarsipkan proyek memindahkannya ke daftar Arsip dan menutup akses pekerja. Kamu dapat memulihkannya kapan saja."}
                </p>
                {archiveError && (
                  <div className="ws-hint-box alert" role="alert">
                    <span>{archiveError}</span>
                  </div>
                )}
                {project?.archived ? (
                  <button
                    type="button"
                    className="ws-primary"
                    disabled={archiveBusy}
                    onClick={() => void executeArchiveToggle(false)}
                  >
                    {archiveBusy ? "Memulihkan…" : "Pulihkan proyek"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ws-danger"
                    disabled={archiveBusy}
                    onClick={() => archiveDialogRef.current?.showModal()}
                  >
                    Arsipkan proyek
                  </button>
                )}

                <dialog
                  ref={archiveDialogRef}
                  className="ws-dialog"
                  aria-labelledby="archive-dialog-title"
                  onClose={onArchiveDialogClose}
                >
                  <h1 id="archive-dialog-title">Arsipkan proyek ini?</h1>
                  <p>
                    Proyek &ldquo;{project?.name}&rdquo; akan dipindahkan ke tab
                    Arsip. Kamu tetap dapat membaca profilnya dan memulihkannya
                    kapan saja.
                  </p>
                  <form method="dialog" className="ws-dialog-actions">
                    <button
                      type="submit"
                      value="cancel"
                      className="ws-outline"
                      autoFocus
                    >
                      Batal
                    </button>
                    <button type="submit" value="archive" className="ws-danger">
                      Ya, arsipkan
                    </button>
                  </form>
                </dialog>
              </section>
            </div>

            <div className="ws-stack">
              {entitlements && (
                <MentorEntitlementCard
                  entitlements={entitlements}
                  policyMode={policy?.aiMode}
                  effectiveMode={policy?.effectiveMode}
                />
              )}

              {project && (
                <section className="ws-card" aria-labelledby="ver-heading">
                  <h2 id="ver-heading">Status versi</h2>
                  <dl className="ws-kv">
                    <div>
                      <dt>Metadata</dt>
                      <dd>v{project.version}</dd>
                    </div>
                    <div>
                      <dt>Kebijakan</dt>
                      <dd>v{project.policyVersion}</dd>
                    </div>
                    <div>
                      <dt>Mode efektif</dt>
                      <dd>{MODE_LABELS[project.effectiveMode]}</dd>
                    </div>
                    <div>
                      <dt>Arsip</dt>
                      <dd>{project.archived ? "Ya" : "Tidak"}</dd>
                    </div>
                  </dl>
                </section>
              )}
            </div>
          </div>
        </>
      )}
    </WorkspaceShell>
  );
}
