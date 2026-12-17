"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Entitlements, Project, SessionInfo } from "./api";
import {
  ApiError,
  DEGREE_LABELS,
  LANGUAGE_LABELS,
  MODE_LABELS,
  STAGE_LABELS,
  fetchEntitlements,
  fetchSession,
  isAbortError,
  listProjects,
  redirectToLogin,
  updateProject,
} from "./api";
import { Art, LineIcon } from "./art";
import { MentorEntitlementCard, WorkspaceShell } from "./shell";

export function ProjectsHub() {
  const [session, setSession] = useState<SessionInfo>();
  const [entitlements, setEntitlements] = useState<Entitlements>();
  const [archived, setArchived] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Project[]>([]);
  const [nextCursor, setNextCursor] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const seqRef = useRef(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("arsip") === "1") {
      setNotice(
        "Proyek berhasil diarsipkan. Kamu bisa memulihkannya kapan saja lewat tab Arsip.",
      );
      window.history.replaceState(null, "", "/proyek");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++seqRef.current;
    setLoading(true);
    setError("");
    setItems([]);
    setNextCursor(undefined);

    async function load() {
      try {
        const currentSession = await fetchSession(controller.signal);
        if (controller.signal.aborted || requestId !== seqRef.current) return;
        setSession(currentSession);
        const [page, ent] = await Promise.all([
          listProjects(
            { archived, q: query || undefined, limit: 12 },
            controller.signal,
          ),
          fetchEntitlements(controller.signal),
        ]);
        if (controller.signal.aborted || requestId !== seqRef.current) return;
        setItems(page.items);
        setNextCursor(page.nextCursor);
        setEntitlements(ent);
      } catch (err) {
        if (isAbortError(err) || requestId !== seqRef.current) return;
        if (err instanceof ApiError && err.status === 401) {
          redirectToLogin("/proyek");
          return;
        }
        setError(
          err instanceof ApiError
            ? err.message
            : "Tidak dapat memuat daftar proyek. Coba muat ulang.",
        );
      } finally {
        if (!controller.signal.aborted && requestId === seqRef.current) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [archived, query]);

  function onSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed.length > 100) {
      setError("Kata pencarian maksimal 100 karakter.");
      return;
    }
    setError("");
    setQuery(trimmed);
  }

  async function onLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const page = await listProjects({
        archived,
        q: query || undefined,
        limit: 12,
        cursor: nextCursor,
      });
      setItems((prev) => [...prev, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin("/proyek");
        return;
      }
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat halaman berikutnya.",
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function onRestore(project: Project) {
    if (!session || restoringId) return;
    setRestoringId(project.id);
    setError("");
    setNotice("");
    try {
      await updateProject(project.id, session.csrfToken, {
        baseVersion: project.version,
        name: project.name,
        stage: project.stage,
        archived: false,
      });
      setItems((prev) => prev.filter((item) => item.id !== project.id));
      setNotice(
        `Proyek "${project.name}" dipulihkan dan tersedia kembali di daftar Aktif.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        redirectToLogin("/proyek");
        return;
      }
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memulihkan proyek. Coba lagi.",
      );
    } finally {
      setRestoringId(null);
    }
  }

  const firstName = session?.name.split(/\s+/)[0] ?? "Peneliti";

  return (
    <WorkspaceShell
      session={session}
      pageTitle="Proyek saya"
      active="proyek"
      projects={archived ? [] : items}
    >
      <section className="ws-hero">
        <div className="ws-hero-body">
          <h1>
            Halo, {firstName}! <Art name="wave" size={34} />
          </h1>
          <p>
            Pilih proyek penelitianmu atau mulai ruang kerja baru. Semua proyek
            tersimpan privat di akunmu dan dimulai dari mode manual.
          </p>
          <div className="ws-actions" style={{ marginTop: 18 }}>
            <a href="/proyek/baru" className="ws-primary">
              Buat proyek baru
              <LineIcon name="arrowRight" size={17} />
            </a>
            {items[0] && !archived && (
              <a href={`/proyek/${items[0].id}`} className="ws-outline">
                Lanjutkan {items[0].name}
              </a>
            )}
          </div>
        </div>
        <img
          src="/lab/workspace/assets/pingo.svg"
          alt=""
          className="ws-hero-pingo"
        />
      </section>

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

      <div className="ws-grid">
        <section className="ws-card" aria-labelledby="projects-list-heading">
          <div className="ws-card-head">
            <h2 id="projects-list-heading">
              {archived ? "Proyek diarsipkan" : "Proyek aktif"}
            </h2>
            <div className="ws-tabs" role="group" aria-label="Filter arsip">
              <button
                type="button"
                className="ws-tab"
                aria-pressed={!archived}
                onClick={() => {
                  setArchived(false);
                  setNotice("");
                }}
              >
                Aktif
              </button>
              <button
                type="button"
                className="ws-tab"
                aria-pressed={archived}
                onClick={() => {
                  setArchived(true);
                  setNotice("");
                }}
              >
                Arsip
              </button>
            </div>
          </div>

          <search className="ws-search-bar">
            <form
              className="ws-search-form"
              method="get"
              action="/proyek"
              onSubmit={onSearchSubmit}
              aria-label="Cari proyek"
            >
              <div
                className="ws-field"
                style={{ flex: "1 1 220px", margin: 0 }}
              >
                <label htmlFor="project-search">
                  Cari berdasarkan nama atau bidang
                </label>
                <input
                  id="project-search"
                  name="q"
                  type="search"
                  className="ws-input"
                  placeholder="Contoh: Tesis Arif atau Manajemen"
                  maxLength={100}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <button type="submit" className="ws-outline">
                Cari
              </button>
              {query && (
                <button
                  type="button"
                  className="ws-outline"
                  onClick={() => {
                    setSearchInput("");
                    setQuery("");
                  }}
                >
                  Reset
                </button>
              )}
            </form>
          </search>

          {loading ? (
            <p role="status">Memuat daftar proyek…</p>
          ) : items.length === 0 ? (
            <div className="ws-hint-box" style={{ display: "block" }}>
              <h3 style={{ marginBottom: 6 }}>
                {query
                  ? "Tidak ada proyek yang cocok"
                  : archived
                    ? "Belum ada proyek yang diarsipkan"
                    : "Kamu belum punya proyek penelitian"}
              </h3>
              <p style={{ marginBottom: 14 }}>
                {query
                  ? `Pencarian "${query}" tidak menemukan proyek di daftar ${archived ? "arsip" : "aktif"}.`
                  : archived
                    ? "Proyek yang diarsipkan tetap dapat kamu baca dan pulihkan dari tab ini."
                    : "Mulai dari nama kerja sementara tanpa harus menunggu judul final. Kamu bisa mengubahnya kapan saja."}
              </p>
              {!archived && !query && (
                <div className="ws-actions">
                  <a href="/proyek/baru" className="ws-primary">
                    Buat proyek pertama
                    <LineIcon name="arrowRight" size={16} />
                  </a>
                  <a href="/proyek/baru?tahap=proposal" className="ws-outline">
                    Saya sudah punya draf
                  </a>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="ws-cards-grid">
                {items.map((project) => (
                  <article key={project.id} className="ws-proj-item">
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 12,
                      }}
                    >
                      <span className="ws-iconbox" aria-hidden="true">
                        <Art
                          name={project.degree === "S2" ? "cap" : "books"}
                          size={24}
                        />
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h3>{project.name}</h3>
                        <small>
                          {DEGREE_LABELS[project.degree]}
                          {project.field ? ` · ${project.field}` : ""} ·{" "}
                          {LANGUAGE_LABELS[project.language]}
                        </small>
                      </div>
                    </div>

                    <div className="ws-pills" style={{ marginTop: 0 }}>
                      <span className="ws-pill gray">
                        {STAGE_LABELS[project.stage]}
                      </span>
                      <span className="ws-pill">
                        {MODE_LABELS[project.effectiveMode]}
                      </span>
                      <span className="ws-pill gray">v{project.version}</span>
                      {project.archived && (
                        <span className="ws-pill amber">Diarsipkan</span>
                      )}
                    </div>

                    <div className="ws-proj-footer">
                      <a href={`/proyek/${project.id}`} className="ws-primary">
                        Buka ikhtisar
                      </a>
                      {project.archived ? (
                        <button
                          type="button"
                          className="ws-outline"
                          disabled={restoringId === project.id}
                          onClick={() => void onRestore(project)}
                        >
                          {restoringId === project.id
                            ? "Memulihkan…"
                            : "Pulihkan"}
                        </button>
                      ) : (
                        <a
                          href={`/proyek/${project.id}/pengaturan`}
                          className="ws-outline"
                        >
                          Pengaturan
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              {nextCursor && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    marginTop: 18,
                  }}
                >
                  <button
                    type="button"
                    className="ws-outline"
                    disabled={loadingMore}
                    onClick={() => void onLoadMore()}
                  >
                    {loadingMore ? "Memuat…" : "Muat lebih banyak"}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <div className="ws-stack">
          {entitlements && (
            <MentorEntitlementCard entitlements={entitlements} />
          )}

          <section className="ws-card" aria-labelledby="guide-card-heading">
            <h2 id="guide-card-heading" style={{ marginBottom: 10 }}>
              Mulai terarah
            </h2>
            <ul className="ws-rail">
              <li className="done">
                <span className="ws-stage-icon" aria-hidden="true">
                  <Art name="compass" size={28} />
                </span>
                <div className="ws-stage-row">
                  <div>
                    <b>1. Nama kerja dulu</b>
                    <small>Tidak perlu menunggu judul final.</small>
                  </div>
                </div>
              </li>
              <li>
                <span className="ws-stage-icon" aria-hidden="true">
                  <Art name="plan" size={28} />
                </span>
                <div className="ws-stage-row">
                  <div>
                    <b>2. Catat pedoman</b>
                    <small>Konfirmasi batas bantuan kampus.</small>
                  </div>
                </div>
              </li>
              <li>
                <span className="ws-stage-icon" aria-hidden="true">
                  <Art name="review" size={28} />
                </span>
                <div className="ws-stage-row">
                  <div>
                    <b>3. Kelola versi</b>
                    <small>Arsip &amp; riwayat tersimpan rapi.</small>
                  </div>
                </div>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </WorkspaceShell>
  );
}
