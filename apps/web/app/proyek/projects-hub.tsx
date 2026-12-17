"use client";
import { useState } from "react";
import {
  listProjects,
  STAGE_LABELS,
  updateProject,
  type Project,
  type SessionInfo,
  type ProjectPage,
} from "./api";
import { Art, LineIcon } from "./art";
import { Modal, useAction, useData } from "./ui";
import { NewProjectActions } from "./welcome";
import { CreateProject, ProjectLauncher } from "./create-project";

export type ProjectFilter = {
  archived?: boolean;
  q?: string;
  missing?: boolean;
  area?: string;
};
type Props = {
  session: SessionInfo;
  project?: Project;
  initial: ProjectFilter;
  close: () => void;
};

export function ProjectsHub({ session, project, initial, close }: Props) {
  const [archived, setArchived] = useState(!!initial.archived);
  const [query, setQuery] = useState(initial.q ?? "");
  const [q, search] = useState(query);
  const [creating, create] = useState<"proyek" | "draf">();
  function filter(archive: boolean) {
    setArchived(archive);
    setQuery("");
    search("");
  }
  if (creating)
    return (
      <CreateProject
        session={session}
        draft={creating === "draf"}
        close={() => create(undefined)}
      />
    );
  return (
    <Modal title="Proyek saya" className="project-panel" close={close}>
      {initial.missing && (
        <p className="warning" role="alert">
          Proyek tidak tersedia atau kamu tidak memiliki akses.
        </p>
      )}
      {initial.area && (
        <p>Buat atau pulihkan proyek untuk membuka {initial.area}.</p>
      )}
      <div className="project-filters" role="group" aria-label="Status proyek">
        <button aria-pressed={!archived} onClick={() => filter(false)}>
          Aktif
        </button>
        <button aria-pressed={archived} onClick={() => filter(true)}>
          Arsip
        </button>
      </div>
      <form
        className="row"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          search(query.trim());
        }}
      >
        <input
          className="grow"
          type="search"
          name="q"
          placeholder="Cari nama atau bidang studi"
          aria-label="Cari proyek"
          value={query}
          maxLength={100}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!e.target.value) search("");
          }}
        />
        <button className="action outline">Cari</button>
      </form>
      {q && (
        <div className="spread">
          <span className="grow">Hasil untuk “{q}”</span>
          <button className="text" onClick={() => filter(archived)}>
            Hapus pencarian
          </button>
        </div>
      )}
      <ProjectResults
        key={JSON.stringify([archived, q])}
        archived={archived}
        q={q}
        project={project}
        session={session}
        close={close}
      />
      <div className="project-actions">
        <ProjectLauncher.Provider value={create}>
          <NewProjectActions />
        </ProjectLauncher.Provider>
      </div>
    </Modal>
  );
}

function ProjectResults({
  session,
  project,
  archived,
  q,
  close,
}: Omit<Props, "initial"> & { archived: boolean; q: string }) {
  const [load] = useState(
    () => (signal: AbortSignal) =>
      listProjects({ archived, q, limit: 16 }, signal),
  );
  const { data, error } = useData(load);
  const [more, setMore] = useState<ProjectPage>();
  const a = useAction();
  if (error)
    return (
      <p role="alert" className="warning">
        {error}
      </p>
    );
  if (!data) return <p role="status">Memuat proyek…</p>;
  const { items, nextCursor } = more ?? data;
  if (!items.length)
    return (
      <div className="project-empty" role="status">
        <Art name={archived ? "paper" : "books"} size={42} />
        <h3>
          {q
            ? "Proyek tidak ditemukan"
            : archived
              ? "Arsip masih kosong"
              : "Belum ada proyek aktif"}
        </h3>
        <p>
          {q
            ? "Coba nama atau bidang studi lain."
            : archived
              ? "Proyek yang kamu arsipkan akan muncul di sini."
              : "Buat proyek baru atau pulihkan proyek dari tab Arsip."}
        </p>
      </div>
    );
  return (
    <div
      className="project-results"
      aria-label={archived ? "Proyek diarsipkan" : "Proyek aktif"}
      role="region"
    >
      {items.map((p) => {
        const current = p.id === project?.id;
        const label = (
          <>
            <span className="tile seminar">
              <Art name="cap" size={24} />
            </span>
            <span className="grow">
              <b>{p.name}</b>
              <small>
                {[p.degree, p.field, STAGE_LABELS[p.stage]]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
          </>
        );
        if (archived)
          return (
            <div className="pick" key={p.id}>
              {label}
              <Restore session={session} project={p} />
            </div>
          );
        if (current)
          return (
            <button
              key={p.id}
              className="pick"
              aria-current="true"
              onClick={close}
            >
              {label}
              <span className="current-project">
                <LineIcon name="check" size={16} />
                Dibuka
              </span>
            </button>
          );
        return (
          <a key={p.id} className="pick" href={"/proyek/" + p.id}>
            {label}
            <LineIcon name="chevronRight" />
          </a>
        );
      })}
      {nextCursor && (
        <button
          className="text"
          disabled={a.busy}
          onClick={() =>
            a.run(nextCursor, async () => {
              const next = await listProjects({
                archived,
                q,
                cursor: nextCursor,
                limit: 16,
              });
              setMore({ ...next, items: [...items, ...next.items] });
            })
          }
        >
          {a.busy ? "Memuat…" : "Tampilkan lagi"}
        </button>
      )}
      {a.feedback}
    </div>
  );
}
function Restore({
  session,
  project: p,
}: {
  session: SessionInfo;
  project: Project;
}) {
  const a = useAction();
  return (
    <div>
      {a.feedback}
      <button
        className="action outline"
        disabled={a.busy}
        onClick={() =>
          a.run(p.version, async (key) => {
            await updateProject(
              p.id,
              session.csrfToken,
              {
                baseVersion: p.version,
                name: p.name,
                stage: p.stage,
                archived: false,
              },
              key,
            );
            location.assign("/proyek/" + p.id);
          })
        }
      >
        {a.busy ? "Memulihkan…" : "Pulihkan"}
      </button>
    </div>
  );
}
