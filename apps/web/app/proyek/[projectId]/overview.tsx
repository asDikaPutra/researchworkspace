"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  Entitlements,
  Policy,
  Project,
  ProjectStage,
  SessionInfo,
} from "../api";
import {
  ApiError,
  DEGREE_LABELS,
  LANGUAGE_LABELS,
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
  updateProject,
} from "../api";
import { Art, LineIcon } from "../art";
import type { ArtName } from "../art";
import { MentorEntitlementCard, WorkspaceShell } from "../shell";

const STAGES: { key: ProjectStage; icon: ArtName; desc: string }[] = [
  {
    key: "explore",
    icon: "bulb",
    desc: "Memetakan topik dan pertanyaan riset",
  },
  {
    key: "proposal",
    icon: "plan",
    desc: "Menyusun bab pendahuluan dan metode",
  },
  {
    key: "revision",
    icon: "review",
    desc: "Menindaklanjuti catatan bimbingan",
  },
  { key: "seminar", icon: "cap", desc: "Memeriksa kesiapan sebelum seminar" },
];

export function ProjectOverview({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo>();
  const [project, setProject] = useState<Project>();
  const [policy, setPolicy] = useState<Policy>();
  const [entitlements, setEntitlements] = useState<Entitlements>();
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError("");
    setProject(undefined);
    setPolicy(undefined);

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
        setPolicy(pol);
        setEntitlements(ent);
        const merged = activePage.items.some((item) => item.id === proj.id)
          ? activePage.items
          : [proj, ...activePage.items];
        setAllProjects(merged);
      } catch (err) {
        if (isAbortError(err)) return;
        if (err instanceof ApiError && err.status === 401) {
          redirectToLogin(`/proyek/${projectId}`);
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
            : "Tidak dapat memuat ikhtisar proyek.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [projectId]);

  async function onRestore() {
    if (!session || !project || restoring) return;
    setRestoring(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateProject(project.id, session.csrfToken, {
        baseVersion: project.version,
        name: project.name,
        stage: project.stage,
        archived: false,
      });
      const freshPolicy = await getPolicy(project.id);
      setProject(updated);
      setPolicy(freshPolicy);
      setNotice("Proyek dipulihkan. Pedoman dan pengaturan kembali aktif.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin(`/proyek/${projectId}`);
        return;
      }
      setError(
        err instanceof ApiError ? err.message : "Gagal memulihkan proyek.",
      );
    } finally {
      setRestoring(false);
    }
  }

  const stageIndex = project
    ? STAGES.findIndex((s) => s.key === project.stage)
    : 0;
  const setupDone = policy?.guideline ? 2 : 1;
  const setupPct = Math.round((setupDone / 2) * 100);

  return (
    <WorkspaceShell
      session={session}
      pageTitle={project ? project.name : "Ikhtisar proyek"}
      active="ikhtisar"
      currentProject={project}
      projects={allProjects}
      onSwitchProject={(targetId) => router.push(`/proyek/${targetId}`)}
    >
      {loading ? (
        <section className="ws-card">
          <p role="status">Memuat proyek…</p>
        </section>
      ) : notFound ? (
        <section className="ws-card" role="alert">
          <h1 style={{ marginBottom: 8 }}>Proyek tidak dapat diakses.</h1>
          <p style={{ marginBottom: 18 }}>
            Proyek mungkin tidak tersedia, sudah dihapus, atau bukan milik akun
            yang sedang masuk.
          </p>
          <a href="/proyek" className="ws-primary">
            Kembali ke proyek saya
          </a>
        </section>
      ) : (
        <>
          {notice && (
            <div className="ws-hint-box" role="status">
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="ws-hint-box alert" role="alert">
              <span>{error}</span>
            </div>
          )}
          {project?.archived && (
            <div className="ws-hint-box warn" role="status">
              <span>
                Proyek ini sedang diarsipkan. Isi penelitian dan pedoman
                disembunyikan sampai kamu memulihkannya.
              </span>
              <button
                type="button"
                className="ws-outline"
                disabled={restoring}
                onClick={() => void onRestore()}
              >
                {restoring ? "Memulihkan…" : "Pulihkan proyek"}
              </button>
            </div>
          )}

          {project && (
            <>
              <section className="ws-hero">
                <div className="ws-hero-body">
                  <h1>
                    {project.name} <Art name="wave" size={32} />
                  </h1>
                  <p>
                    {DEGREE_LABELS[project.degree]}
                    {project.field ? ` · ${project.field}` : ""} ·{" "}
                    {LANGUAGE_LABELS[project.language]}
                  </p>
                  <div className="ws-progress">
                    <div className="ws-track" aria-hidden="true">
                      <span style={{ width: `${setupPct}%` }} />
                    </div>
                    <span>{setupDone}/2 persiapan</span>
                  </div>
                  <div className="ws-actions">
                    {!project.archived ? (
                      <a
                        href={
                          policy?.guideline
                            ? `/proyek/${project.id}/pengaturan`
                            : `/proyek/${project.id}/mulai`
                        }
                        className="ws-primary"
                      >
                        {policy?.guideline
                          ? "Kelola pengaturan proyek"
                          : "Konfirmasi pedoman sekarang"}
                        <LineIcon name="arrowRight" size={17} />
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="ws-primary"
                        disabled={restoring}
                        onClick={() => void onRestore()}
                      >
                        {restoring ? "Memulihkan…" : "Pulihkan proyek"}
                      </button>
                    )}
                    <a
                      href={`/proyek/${project.id}/pengaturan`}
                      className="ws-outline"
                    >
                      Pengaturan
                    </a>
                  </div>
                </div>
                <img
                  src="/lab/workspace/assets/pingo.svg"
                  alt=""
                  className="ws-hero-pingo"
                />
              </section>

              <div className="ws-grid">
                <div className="ws-stack">
                  <section className="ws-card" aria-labelledby="stages-heading">
                    <div className="ws-card-head">
                      <h2 id="stages-heading">Jalur tahap penelitian</h2>
                      <span className="ws-pill">
                        Tahap aktif: {STAGE_LABELS[project.stage]}
                      </span>
                    </div>
                    <ul className="ws-rail">
                      {STAGES.map((st, idx) => {
                        const isDone = idx < stageIndex;
                        const isCurrent = idx === stageIndex;
                        return (
                          <li key={st.key} className={isDone ? "done" : ""}>
                            <span className="ws-stage-icon" aria-hidden="true">
                              <Art name={st.icon} size={28} />
                              {isDone && (
                                <span className="ws-stage-check">
                                  <LineIcon name="check" size={12} />
                                </span>
                              )}
                            </span>
                            <a
                              href={`/proyek/${project.id}/pengaturan`}
                              className={
                                "ws-stage-row" + (isCurrent ? " current" : "")
                              }
                            >
                              <div>
                                <b>{STAGE_LABELS[st.key]}</b>
                                <small>{st.desc}</small>
                              </div>
                              {isCurrent ? (
                                <span className="ws-pill">Aktif</span>
                              ) : isDone ? (
                                <span className="ws-pill gray">Selesai</span>
                              ) : (
                                <LineIcon name="chevronRight" size={18} />
                              )}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </section>

                  <section
                    className="ws-card"
                    aria-labelledby="guideline-heading"
                  >
                    <div className="ws-card-head">
                      <h2 id="guideline-heading">
                        Pedoman &amp; batas bantuan
                      </h2>
                      {!project.archived && (
                        <a
                          href={`/proyek/${project.id}/mulai`}
                          className="ws-outline"
                          style={{ minHeight: 38, padding: "7px 13px" }}
                        >
                          Ubah pedoman
                        </a>
                      )}
                    </div>
                    {policy?.guideline ? (
                      <div className="ws-guideline-quote">
                        <strong>
                          {policy.guideline.origin} · Batas{" "}
                          {MODE_LABELS[policy.guideline.maximumMode]}
                        </strong>
                        <p>{policy.guideline.rules}</p>
                        {policy.confirmedAt && (
                          <small style={{ display: "block", marginTop: 8 }}>
                            Dikonfirmasi pada {formatDateId(policy.confirmedAt)}{" "}
                            (kebijakan v{policy.policyVersion})
                          </small>
                        )}
                      </div>
                    ) : (
                      <div
                        className="ws-hint-box warn"
                        style={{ marginBottom: 0 }}
                      >
                        <span>
                          {project.archived
                            ? "Pedoman disembunyikan selama proyek diarsipkan."
                            : "Belum ada pedoman terkonfirmasi. Tanpa pedoman terverifikasi, izin efektif proyek tetap Manual."}
                        </span>
                        {!project.archived && (
                          <a
                            href={`/proyek/${project.id}/mulai`}
                            className="ws-outline"
                          >
                            Catat pedoman
                          </a>
                        )}
                      </div>
                    )}
                  </section>
                </div>

                <div className="ws-stack">
                  {entitlements && (
                    <MentorEntitlementCard
                      entitlements={entitlements}
                      policyMode={policy?.aiMode}
                      effectiveMode={policy?.effectiveMode}
                      actionHref={`/proyek/${project.id}/pengaturan`}
                      actionLabel="Atur mode & pedoman"
                    />
                  )}

                  <section className="ws-card" aria-labelledby="meta-heading">
                    <h2 id="meta-heading">Ringkasan versi</h2>
                    <dl className="ws-kv">
                      <div>
                        <dt>Versi metadata</dt>
                        <dd>v{project.version}</dd>
                      </div>
                      <div>
                        <dt>Versi kebijakan</dt>
                        <dd>v{project.policyVersion}</dd>
                      </div>
                      <div>
                        <dt>Mode efektif</dt>
                        <dd>{MODE_LABELS[project.effectiveMode]}</dd>
                      </div>
                      <div>
                        <dt>Status</dt>
                        <dd>{project.archived ? "Diarsipkan" : "Aktif"}</dd>
                      </div>
                    </dl>
                  </section>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </WorkspaceShell>
  );
}
