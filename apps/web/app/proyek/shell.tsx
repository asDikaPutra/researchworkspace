"use client";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Entitlements, Project, SessionInfo } from "./api";
import {
  DEGREE_LABELS,
  MODE_LABELS,
  PLAN_STATE_LABELS,
  STAGE_LABELS,
  formatDateId,
} from "./api";
import { Art, LineIcon } from "./art";

export type ShellNavKey =
  "proyek" | "baru" | "ikhtisar" | "mulai" | "pengaturan";

export function WorkspaceShell({
  session,
  pageTitle,
  active,
  currentProject,
  projects = [],
  onSwitchProject,
  children,
}: {
  session?: SessionInfo;
  pageTitle: string;
  active: ShellNavKey;
  currentProject?: Project;
  projects?: Project[];
  onSwitchProject?: (projectId: string) => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const switcherRef = useRef<HTMLDialogElement>(null);

  function openSwitcher() {
    setDrawerOpen(false);
    switcherRef.current?.showModal();
  }

  return (
    <div
      className={
        "ws" +
        (collapsed ? " ws-collapsed" : "") +
        (drawerOpen ? " ws-drawer-open" : "")
      }
    >
      <div
        className="ws-shade"
        aria-hidden="true"
        onClick={() => setDrawerOpen(false)}
      />

      <aside className="ws-aside" aria-label="Menu utama">
        <div className="ws-brand-row">
          <a
            href="/proyek"
            className="ws-brand"
            aria-label="Risetku beranda proyek"
          >
            <Art name="logo" size={36} />
            Risetku
          </a>
          <button
            type="button"
            className="ws-bare ws-mobile-only"
            aria-label="Tutup menu"
            onClick={() => setDrawerOpen(false)}
          >
            <LineIcon name="x" />
          </button>
        </div>

        <button
          type="button"
          className="ws-project-box"
          onClick={openSwitcher}
          aria-label="Pilih atau pindah proyek"
        >
          <span className="ws-iconbox" aria-hidden="true">
            <Art
              name={currentProject?.degree === "S2" ? "cap" : "books"}
              size={24}
            />
          </span>
          <span className="ws-project-box-text">
            <strong>
              {currentProject ? currentProject.name : "Proyek saya"}
            </strong>
            <small>
              {currentProject
                ? `${currentProject.degree} · ${STAGE_LABELS[currentProject.stage]}`
                : projects.length > 0
                  ? `${projects.length} proyek tersedia`
                  : "Pilih atau buat proyek"}
            </small>
          </span>
          <LineIcon name="chevronDown" size={16} />
        </button>

        <div className="ws-eyebrow">RUANG KERJA</div>
        <nav className="ws-nav-list" aria-label="Navigasi proyek">
          <a
            href="/proyek"
            className="ws-nav-item"
            aria-current={active === "proyek" ? "page" : undefined}
            onClick={() => setDrawerOpen(false)}
          >
            <Art name="home" size={24} />
            <span>Proyek saya</span>
          </a>
          <a
            href="/proyek/baru"
            className="ws-nav-item"
            aria-current={active === "baru" ? "page" : undefined}
            onClick={() => setDrawerOpen(false)}
          >
            <Art name="compass" size={24} />
            <span>Buat proyek</span>
          </a>

          {currentProject && (
            <>
              <div
                className="ws-eyebrow"
                style={{ marginTop: 18, marginBottom: 8 }}
              >
                PROYEK AKTIF
              </div>
              <a
                href={`/proyek/${currentProject.id}`}
                className="ws-nav-item"
                aria-current={active === "ikhtisar" ? "page" : undefined}
                onClick={() => setDrawerOpen(false)}
              >
                <Art name="bulb" size={24} />
                <span>Ikhtisar</span>
              </a>
              <a
                href={`/proyek/${currentProject.id}/mulai`}
                className="ws-nav-item"
                aria-current={active === "mulai" ? "page" : undefined}
                onClick={() => setDrawerOpen(false)}
              >
                <Art name="plan" size={24} />
                <span>Persiapan</span>
              </a>
              <a
                href={`/proyek/${currentProject.id}/pengaturan`}
                className="ws-nav-item"
                aria-current={active === "pengaturan" ? "page" : undefined}
                onClick={() => setDrawerOpen(false)}
              >
                <Art name="review" size={24} />
                <span>Pengaturan</span>
              </a>
            </>
          )}
        </nav>

        <div className="ws-sidefoot">
          <a href="/lab/workspace/index.html" className="ws-nav-item">
            <LineIcon name="flask" size={18} />
            <span>Ruang latihan</span>
          </a>
          <a href="/akun" className="ws-nav-item">
            <LineIcon name="shield" size={18} />
            <span>Keamanan akun</span>
          </a>
        </div>
      </aside>

      <div className="ws-area">
        <header className="ws-header">
          <div className="ws-top">
            <div className="ws-top-left">
              <button
                type="button"
                className="ws-bare ws-desktop-only"
                aria-label={
                  collapsed
                    ? "Buka panel navigasi"
                    : "Sembunyikan panel navigasi"
                }
                aria-expanded={!collapsed}
                onClick={() => setCollapsed((v) => !v)}
              >
                <LineIcon name="panel" />
              </button>
              <button
                type="button"
                className="ws-bare ws-mobile-only"
                aria-label="Buka menu navigasi"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <LineIcon name="menu" />
              </button>
              <h2>{pageTitle}</h2>
            </div>

            <div className="ws-top-right">
              {session && (
                <a href="/akun" className="ws-profile">
                  <span className="ws-avatar" aria-hidden="true">
                    {session.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="ws-profile-name">{session.name}</span>
                </a>
              )}
            </div>
          </div>
        </header>

        <main className="ws-main">
          {children}
          <p className="ws-note-foot">
            Mode awal selalu manual. Gunakan data contoh selama tahap
            pengembangan lokal.
          </p>
        </main>
      </div>

      <dialog
        ref={switcherRef}
        className="ws-dialog"
        aria-labelledby="switcher-dialog-title"
      >
        <div className="ws-card-head">
          <h1 id="switcher-dialog-title" style={{ margin: 0 }}>
            Pilih proyek
          </h1>
          <form method="dialog">
            <button
              type="submit"
              className="ws-bare"
              aria-label="Tutup dialog pilih proyek"
              autoFocus
            >
              <LineIcon name="x" />
            </button>
          </form>
        </div>
        <p>
          Pindah proyek langsung membersihkan konteks proyek sebelumnya agar
          tidak ada data lama yang terbawa.
        </p>

        {projects.length === 0 ? (
          <div className="ws-hint-box" style={{ marginTop: 14 }}>
            <span>Kamu belum punya proyek aktif.</span>
          </div>
        ) : (
          <div className="ws-switch-list">
            {projects.map((item) => {
              const isCurrent = item.id === currentProject?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={"ws-switch-item" + (isCurrent ? " active" : "")}
                  onClick={() => {
                    switcherRef.current?.close();
                    if (isCurrent) return;
                    if (onSwitchProject) {
                      onSwitchProject(item.id);
                    } else {
                      window.location.assign(`/proyek/${item.id}`);
                    }
                  }}
                >
                  <div style={{ textAlign: "left", minWidth: 0 }}>
                    <strong style={{ display: "block" }}>{item.name}</strong>
                    <small>
                      {DEGREE_LABELS[item.degree]} · {STAGE_LABELS[item.stage]}
                      {item.archived ? " · Arsip" : ""}
                    </small>
                  </div>
                  <span className={"ws-pill" + (isCurrent ? "" : " gray")}>
                    {isCurrent ? "Aktif" : "Buka"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="ws-dialog-actions">
          <a href="/proyek" className="ws-outline">
            Semua proyek
          </a>
          <a href="/proyek/baru" className="ws-primary">
            <LineIcon name="plus" size={16} />
            Buat proyek baru
          </a>
        </div>
      </dialog>
    </div>
  );
}

export function MentorEntitlementCard({
  entitlements,
  policyMode,
  effectiveMode,
  actionHref,
  actionLabel,
}: {
  entitlements: Entitlements;
  policyMode?: "manual" | "review" | "draft";
  effectiveMode?: "manual" | "review" | "draft";
  actionHref?: string;
  actionLabel?: string;
}) {
  const ops = entitlements.operations;
  return (
    <section
      className="ws-card ws-mentor"
      aria-labelledby="mentor-entitlement-heading"
    >
      <div className="ws-mentor-decor" aria-hidden="true">
        <Art name="star" size={74} />
      </div>
      <div className="ws-card-head" style={{ marginBottom: 4 }}>
        <h2 id="mentor-entitlement-heading">Mentor AI &amp; paket</h2>
        <span className="ws-pill purple">
          {entitlements.plan} v{entitlements.planVersion} ·{" "}
          {PLAN_STATE_LABELS[entitlements.state]}
        </span>
      </div>
      <p>
        {ops.length === 0
          ? "Belum ada periode kuota aktif. Mode bantuan tetap Manual dan seluruh alur penelitian manual dapat kamu pakai tanpa batas."
          : `Operasi tersedia: ${ops.map((op) => MODE_LABELS[op]).join(", ")}. Sisa saldo ${entitlements.quota?.available ?? 0} dari ${entitlements.quota?.allowance ?? 0} unit.`}
      </p>
      <div className="ws-pills" style={{ marginTop: 0, marginBottom: 14 }}>
        {policyMode && (
          <span className="ws-pill gray">
            Pilihan: {MODE_LABELS[policyMode]}
          </span>
        )}
        {effectiveMode && (
          <span className="ws-pill">Efektif: {MODE_LABELS[effectiveMode]}</span>
        )}
        {entitlements.quota && (
          <span className="ws-pill amber">
            Periode s.d. {formatDateId(entitlements.quota.endsAt)}
          </span>
        )}
      </div>
      {actionHref && actionLabel && (
        <a
          href={actionHref}
          className="ws-outline"
          style={{ color: "#6744aa", borderColor: "#dbd1f6" }}
        >
          {actionLabel}
          <LineIcon name="arrowRight" size={16} />
        </a>
      )}
    </section>
  );
}
