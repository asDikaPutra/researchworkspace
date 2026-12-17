"use client";
import { useState } from "react";
import {
  fetchSession,
  listProjects,
  STAGE_LABELS,
  type ProjectPage,
} from "./api";
import { Art, LineIcon } from "./art";
import { Shell, Restore, useAction, useData } from "./shell";
import { NewProjectActions } from "./welcome";

async function loadProjects(signal: AbortSignal) {
  const session = await fetchSession(signal);
  const params = new URLSearchParams(location.search);
  const archived = params.get("arsip") === "1";
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const page = await listProjects({ archived, q, limit: 16 }, signal);
  return { session, archived, q, page, missing: params.has("akses") };
}

export function ProjectsHub() {
  const { data, waiting } = useData(loadProjects);
  const [more, setMore] = useState<ProjectPage>();
  const a = useAction();
  if (!data) return waiting;
  const { session, archived, q, page, missing } = data;
  const { items, nextCursor } = more ?? page;
  const title = archived ? "Arsip" : "Proyek saya";
  return (
    <Shell session={session} title={title}>
      {missing && (
        <p className="warning" role="alert">
          Proyek tidak tersedia atau kamu tidak memiliki akses.
        </p>
      )}
      <div className="spread">
        <h1>{title}</h1>
        {!archived && <NewProjectActions />}
      </div>

      <section className="card stack">
        <form className="row" action="/proyek" role="search">
          {archived && <input type="hidden" name="arsip" value="1" />}
          <input
            className="grow"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Cari nama proyek"
            aria-label="Nama proyek"
            maxLength={100}
          />
          <button className="action outline">Cari</button>
          {q && (
            <a className="text" href={archived ? "/proyek?arsip=1" : "/proyek"}>
              Hapus pencarian
            </a>
          )}
        </form>{" "}
        {items.map((p) => (
          <div className="spread item" key={p.id}>
            <a className="group grow" href={"/proyek/" + p.id}>
              <span className="tile seminar">
                <Art name="cap" />
              </span>
              <span className="grow">
                <b>{p.name}</b>
                <small>
                  {[p.degree, p.field, STAGE_LABELS[p.stage]]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
              {!archived && <LineIcon name="chevronRight" />}
            </a>
            {archived && <Restore project={p} session={session} />}
          </div>
        ))}
        {!items.length && (
          <p>
            {q
              ? "Tidak ada proyek yang cocok."
              : archived
                ? "Belum ada proyek yang diarsipkan."
                : "Buat proyek untuk menyimpan riset pertamamu."}
          </p>
        )}
        {nextCursor && (
          <button
            className="action outline"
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
            Tampilkan lagi
          </button>
        )}
        {a.feedback}
      </section>
    </Shell>
  );
}
