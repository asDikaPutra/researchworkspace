"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ProjectsHub, type ProjectFilter } from "./projects-hub";
import { Modal, useData } from "./ui";
export { Modal, useAction, useData, field } from "./ui";
import { CreateProject, CreateButton, ProjectLauncher } from "./create-project";
import {
  openRecovery,
  forgetOnboarding,
  type Recovery,
} from "./onboarding-recovery";
import { Welcome } from "./welcome";
import { Art, LineIcon, type ArtName } from "./art";
import {
  ApiError,
  fetchSession,
  claimFirstProjectPrompt,
  listProjects,
  getProject,
  getWorkspace,
  redirectToLogin,
  changeWorkspace,
  type WorkspaceUpdate,
  type Workspace,
  type Project,
  type SessionInfo,
} from "./api";

export const modules = {
  eksplorasi: ["Eksplorasi", "compass", "Eksplorasi topik"],
  pustaka: ["Pustaka", "books", "Kajian pustaka"],
  rancangan: ["Rancangan", "plan", "Metode penelitian"],
  naskah: ["Naskah", "paper", "Penulisan proposal"],
  tinjauan: ["Tinjauan", "review", "Tinjauan dan revisi"],
  seminar: ["Seminar", "cap", "Seminar proposal"],
} as const;
export type Area = keyof typeof modules;
export const areas = Object.keys(modules) as Area[];
export const subpages = {
  beranda: "Beranda",
  tugas: "Peta kerja",
  profil: "Profil penelitian",
  pengaturan: "Pengaturan proyek",
  mulai: "Persiapan proyek",
};
export type Section = Area | keyof typeof subpages;
export type Session = SessionInfo;
export type Context = {
  session: Session;
  project: Project;
  work: Workspace;
  root: string;
  save: (input: WorkspaceUpdate["change"], key: string) => Promise<void>;
};
function lastKey(session: Session) {
  return "risetku:last:" + session.accountId;
}
function Switcher({
  project,
  manage,
}: {
  project: Project;
  manage: () => void;
}) {
  const { data, error } = useData(recent);
  const others = data?.items.filter((p) => p.id !== project.id) ?? [];
  return (
    <>
      <div className="project-list">
        {[project, ...others].map((p) => (
          <a
            key={p.id}
            href={"/proyek/" + p.id}
            className="pick"
            aria-current={p.id === project.id ? "true" : undefined}
          >
            <Art name="cap" />
            <span className="grow">
              {p.name}
              <small>
                {p.degree}
                {p.field && " · " + p.field}
              </small>
            </span>
            {p.id === project.id && <LineIcon name="check" />}
          </a>
        ))}
        {!data && <p role="status">{error || "Memuat proyek…"}</p>}
      </div>
      <CreateButton className="action outline">
        <LineIcon name="plus" /> Buat proyek baru
      </CreateButton>
      <button className="text" aria-haspopup="dialog" onClick={manage}>
        <Art name="books" size={20} />
        Kelola semua proyek
      </button>
      <a className="text" href={"/proyek/" + project.id + "/pengaturan"}>
        <LineIcon name="settings" />
        Pengaturan proyek ini
      </a>
    </>
  );
}
function recent(signal: AbortSignal) {
  return listProjects({ archived: false, limit: 6 }, signal);
}
function AccountGuard({ session }: { session: Session }) {
  useEffect(() => {
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        if ((await fetchSession()).accountId !== session.accountId)
          location.replace("/beranda");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) redirectToLogin();
      }
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) void check();
    }
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", check);
    const timeout = setTimeout(
      () => void check(),
      Math.min(
        Math.max(Date.parse(session.expiresAt) - Date.now(), 0),
        2147483647,
      ),
    );
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session]);
  return null;
}
type Onboarding = { automatic: boolean; recovery?: Recovery };

export function Shell({
  session,
  project,
  section,
  title,
  children,
  work,
  onboarding,
}: {
  session: Session;
  project?: Project;
  section?: Section;
  title: string;
  children?: ReactNode;
  work?: Workspace;
  onboarding?: Onboarding;
}) {
  const [panel, setPanel] = useState<ProjectFilter | undefined>(() => {
    if (typeof window === "undefined" || location.pathname !== "/beranda")
      return;
    const params = new URLSearchParams(location.search);
    const mode = params.get("panel");
    if (mode === "aktif" || mode === "arsip" || mode === "akses")
      return {
        archived: mode === "arsip",
        missing: mode === "akses",
        q: params.get("q")?.trim().slice(0, 100),
      };
  });
  const [modal, show] = useState(() => {
    if (onboarding?.automatic) return "pertama";
    if (typeof window === "undefined" || location.pathname !== "/beranda")
      return "";
    const mode = new URLSearchParams(location.search).get("buat");
    return mode === "proyek" || mode === "draf" ? mode : "";
  });
  useEffect(() => {
    if (location.pathname !== "/beranda") return;
    const url = new URL(location.href);
    if (!url.searchParams.has("buat") && !url.searchParams.has("panel")) return;
    for (const key of ["buat", "panel", "q"]) url.searchParams.delete(key);
    history.replaceState(history.state, "", url);
  }, []);
  function manage(initial: ProjectFilter = {}) {
    show("");
    setPanel(initial);
  }
  function switchProject() {
    if (project) show("Proyek saya");
    else manage();
  }
  const [compact, collapse] = useState(false);
  const root = project ? "/proyek/" + project.id : "";
  const projectLabel = project
    ? "Ganti proyek, " + project.name
    : "Proyek saya";
  function link(name: string, icon: ArtName, href: string, active: boolean) {
    return (
      <a key={name} href={href} aria-current={active ? "page" : undefined}>
        <Art name={icon} size={24} />
        {name}
      </a>
    );
  }
  const nav = (
    <>
      <a className="brand" href={root || "/beranda"}>
        <Art name="logo" size={35} />
        Risetku
      </a>
      <button
        className="switch"
        aria-haspopup="dialog"
        aria-expanded={modal === "Proyek saya" || !!panel}
        aria-label={projectLabel}
        onClick={switchProject}
      >
        <span className="tile seminar">
          <Art name="cap" size={25} />
        </span>
        <span className="grow">
          <b>{project?.name ?? "Proyek saya"}</b>
          <small>
            {project
              ? project.degree === "S1"
                ? "Sarjana · S1"
                : "Magister · S2"
              : "Kelola proyek"}
          </small>
        </span>
        <LineIcon name="chevronDown" size={16} />
      </button>
      <nav aria-label="Navigasi utama">
        <span className="eyebrow">Ruang kerja</span>
        {link(
          "Beranda",
          "home",
          root || "/beranda",
          !project ||
            ["beranda", "tugas", "profil", "mulai"].includes(section ?? ""),
        )}
        {areas.map((key) => {
          const [name, icon] = modules[key];
          return project ? (
            link(name, icon, root + "/" + key, section === key)
          ) : (
            <button
              key={key}
              aria-haspopup="dialog"
              onClick={() => manage({ area: name })}
            >
              <Art name={icon} size={24} />
              {name}
            </button>
          );
        })}
      </nav>
      <nav className="foot" aria-label="Pengelolaan">
        {project && (
          <a
            href={root + "/pengaturan"}
            aria-current={section === "pengaturan" ? "page" : undefined}
          >
            <LineIcon name="settings" size={20} />
            Pengaturan
          </a>
        )}
        <a href="/akun">
          <LineIcon name="shield" size={20} />
          Akun saya
        </a>
      </nav>
    </>
  );
  return (
    <ProjectLauncher.Provider
      value={(mode) => show(mode === "proyek" && onboarding ? "pertama" : mode)}
    >
      <div className={"rw app" + (compact ? " compact" : "")}>
        <AccountGuard session={session} />
        <a href="#isi" className="skip">
          Lewati navigasi
        </a>
        <aside className="rail">{nav}</aside>
        <div className="pane">
          <header>
            <div className="top">
              <button
                className="icon desktop"
                aria-label="Bilah samping"
                aria-expanded={!compact}
                onClick={() => collapse(!compact)}
              >
                <LineIcon name="panel" size={21} />
              </button>
              <button
                className="icon mobile"
                aria-label="Buka menu"
                onClick={() => show("Menu")}
              >
                <LineIcon name="menu" size={22} />
              </button>
              <div className="grow">
                <h2>{title}</h2>
                <button
                  className="mini-project"
                  aria-haspopup="dialog"
                  aria-label={projectLabel}
                  onClick={switchProject}
                >
                  {project?.name ?? "Proyek saya"}{" "}
                  <LineIcon name="chevronDown" size={13} />
                </button>
              </div>
              {work?.entry && (
                <button
                  className="icon"
                  aria-label="Aktivitas proyek"
                  onClick={() => show("Aktivitas proyek")}
                >
                  <LineIcon name="bell" size={22} />
                </button>
              )}
              <button
                className="account"
                aria-label="Menu akun"
                onClick={() => show("Akun saya")}
              >
                <span className="avatar">
                  {session.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((s) => s[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <b>{session.name}</b>
                <LineIcon name="chevronDown" size={16} />
              </button>
            </div>
          </header>
          <main id="isi">
            {children ?? (
              <Welcome
                name={session.name}
                resume={!!onboarding?.recovery?.current}
              />
            )}
          </main>
        </div>
        {panel ? (
          <ProjectsHub
            session={session}
            project={project}
            initial={panel}
            close={() => setPanel(undefined)}
          />
        ) : modal === "proyek" || modal === "draf" || modal === "pertama" ? (
          <CreateProject
            session={session}
            draft={modal === "draf"}
            firstProject={modal === "pertama"}
            recovery={modal === "pertama" ? onboarding?.recovery : undefined}
            close={() => show("")}
          />
        ) : (
          modal && (
            <Modal
              key={modal}
              title={modal}
              drawer={modal === "Menu"}
              anchored={modal === "Proyek saya" && !compact}
              close={() => show("")}
            >
              {modal === "Menu" ? (
                <div className="rail">{nav}</div>
              ) : modal === "Proyek saya" && project ? (
                <Switcher project={project} manage={() => manage()} />
              ) : modal === "Aktivitas proyek" && work ? (
                <>
                  <p>
                    {work.tasks.filter((t) => !t.done).length} tugas belum
                    selesai di {project?.name}.
                  </p>
                  {work.tasks
                    .filter((t) => t.done)
                    .map((t) => (
                      <div className="item" key={t.id}>
                        <b>{t.title}</b>
                        <p>{t.outcome}</p>
                      </div>
                    ))}
                  <a className="text" href={root + "/tugas"}>
                    Lihat peta kerja <LineIcon name="arrowRight" />
                  </a>
                </>
              ) : (
                <>
                  <div>
                    <b>{session.name}</b>
                    <p>{session.email}</p>
                  </div>
                  <a className="pick" href={root || "/beranda"}>
                    Beranda
                  </a>
                  <button
                    className="pick"
                    aria-haspopup="dialog"
                    onClick={() => manage()}
                  >
                    Proyek saya
                  </button>
                  <a className="pick" href="/akun">
                    Keamanan akun dan keluar
                  </a>
                </>
              )}
            </Modal>
          )
        )}
      </div>
    </ProjectLauncher.Provider>
  );
}
const projectIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

// Older browsers stored just the ID. Keep the start time with the ID so
// a slower tab cannot replace a newer selection after its request finishes.
function lastProject(session: Session): { id?: string; openedAt?: number } {
  try {
    const value = localStorage.getItem(lastKey(session));
    if (!value) return {};
    if (projectIdPattern.test(value)) return { id: value };
    const { id, openedAt } = JSON.parse(value);
    if (typeof id === "string" && Number.isFinite(openedAt))
      return { id, openedAt };
  } catch {}
  return {};
}

// The saved ID is only a hint. Recheck access and archive status on every visit.
async function currentProject(session: Session, signal: AbortSignal) {
  const lastId = lastProject(session).id;
  if (lastId && projectIdPattern.test(lastId)) {
    try {
      const project = await getProject(lastId, signal);
      if (!project.archived) return project;
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
  }
  const { items } = await listProjects({ archived: false, limit: 1 }, signal);
  return items[0];
}

async function firstProjectMode(
  session: Session,
  signal: AbortSignal,
): Promise<Onboarding | undefined> {
  const params = new URLSearchParams(location.search);
  if (
    location.pathname !== "/beranda" ||
    params.has("panel") ||
    params.has("buat")
  )
    return;

  try {
    const archived = await listProjects({ archived: true, limit: 1 }, signal);
    if (archived.items.length) return;
    const prompt = await claimFirstProjectPrompt(session.csrfToken, signal);
    const recovery = await openRecovery(session.accountId, prompt.recoveryKey);
    const saved = recovery?.current;
    return { automatic: saved ? !saved.deferred : prompt.show, recovery };
  } catch (error) {
    // A failed invitation must not block manual creation or archive recovery.
    if (signal.aborted || (error instanceof ApiError && error.status === 401))
      throw error;
    return;
  }
}

export function ProjectFrame({
  projectId,
  section,
  children,
}: {
  projectId?: string;
  section: Section;
  children: (ctx: Context) => ReactNode;
}) {
  const [load] = useState(() => async (signal: AbortSignal) => {
    const openedAt = performance.timeOrigin + performance.now();
    const session = await fetchSession(signal);
    if (projectId !== undefined && !projectIdPattern.test(projectId))
      throw new ApiError(404, "not_found", "Proyek tidak tersedia.");
    const requested =
      projectId === undefined ? undefined : await getProject(projectId, signal);
    if (requested?.archived) {
      if (!signal.aborted) location.replace("/beranda?panel=arsip");
      throw new DOMException("Archived project", "AbortError");
    }
    const project = requested ?? (await currentProject(session, signal));
    const onboarding = project
      ? undefined
      : await firstProjectMode(session, signal);
    const work = project ? await getWorkspace(project.id, signal) : undefined;

    // AccountGuard mounts only after loading. A different account may have
    // signed in on another tab while this tab was waiting for its data.
    const current = await fetchSession(signal);
    signal.throwIfAborted();
    if (current.accountId !== session.accountId) {
      location.replace("/beranda");
      throw new DOMException("Account changed", "AbortError");
    }
    if (!project) return { session: current, onboarding };
    // Also clear a completed draft if the create response was lost.
    forgetOnboarding(current.accountId);
    if (work && (lastProject(session).openedAt ?? 0) < openedAt)
      try {
        localStorage.setItem(
          lastKey(session),
          JSON.stringify({ id: project.id, openedAt }),
        );
      } catch {}
    return { session: current, project, work };
  });
  const { data, waiting } = useData(load);
  const [updated, replace] = useState<Workspace>();
  if (!data) return waiting;
  const { session, project } = data;
  if (!project || !data.work)
    return (
      <Shell session={session} title="Beranda" onboarding={data.onboarding} />
    );
  const work = updated ?? data.work;
  const root = "/proyek/" + project.id;
  const ctx: Context = {
    session,
    project,
    work,
    root,
    save: async (change, key) =>
      replace(
        await changeWorkspace(
          project.id,
          session.csrfToken,
          { baseVersion: work.version, change },
          key,
        ),
      ),
  };
  const title =
    section in subpages
      ? subpages[section as keyof typeof subpages]
      : modules[section as Area][0];
  return (
    <Shell {...data} work={work} section={section} title={title}>
      {!work.entry && section !== "mulai" && section !== "pengaturan" ? (
        <section className="vista">
          <div>
            <h1>{project.name}</h1>
            <p>Pilih titik awal untuk membuka ruang kerja penelitianmu.</p>
            <a className="action" href={root + "/mulai"}>
              Lanjutkan persiapan <LineIcon name="arrowRight" />
            </a>
          </div>
        </section>
      ) : (
        children(ctx)
      )}
    </Shell>
  );
}
