"use client";
import { useState } from "react";
import {
  ApiError,
  fetchSession,
  getProject,
  listProjects,
  STAGE_LABELS,
  type Project,
} from "./api";
import { Art, LineIcon } from "./art";
import { Shell, lastKey, Restore, useAction, useData } from "./shell";

function NewLinks() {
  return (
    <div className="row">
      <a href="/proyek/baru" className="action">
        <LineIcon name="plus" />
        Buat proyek
      </a>
      <a className="text" href="/proyek/baru?jalur=draft">
        Saya sudah punya draf <LineIcon name="arrowRight" />
      </a>
    </div>
  );
}
export function ProjectsHub({ home = false }: { home?: boolean }) {
  const [load] = useState(() => async (signal: AbortSignal) => {
    const session = await fetchSession(signal);
    const params = new URLSearchParams(location.search);
    const archived = !home && params.get("arsip") === "1";
    const q = home ? "" : (params.get("q") ?? "").trim().slice(0, 100);
    const page = await listProjects(
      { archived, q, limit: home ? 4 : 16 },
      signal,
    );
    let last: Project | undefined;
    if (home && page.items.length) {
      let id: string | null = null;
      try {
        id = localStorage.getItem(lastKey(session));
      } catch {}
      last = page.items.find((p) => p.id === id);
      if (!last && id && /^[a-f0-9-]{36}$/.test(id)) {
        try {
          const p = await getProject(id, signal);
          if (!p.archived) last = p;
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 404)) throw e;
        }
      }
      last ??= page.items[0];
    }
    return { session, archived, q, page, last, missing: params.has("akses") };
  });
  const { data, waiting } = useData(load);
  const [more, setMore] = useState<{ items: Project[]; nextCursor?: string }>();
  const a = useAction();
  if (!data) return waiting;
  const { session, archived, q, page, last, missing } = data;
  const { items, nextCursor } = more ?? page;
  const title = home ? "Beranda" : archived ? "Arsip" : "Proyek saya";
  return (
    <Shell session={session} title={title}>
      {missing && (
        <p className="warning" role="alert">
          Proyek tidak tersedia atau kamu tidak memiliki akses.
        </p>
      )}
      {home ? (
        <section className="vista">
          <div>
            <h1>
              Halo, {session.name.split(" ")[0]}! <Art name="wave" size={34} />
            </h1>
            {last ? (
              <>
                <p>
                  Lanjutkan penelitianmu di <b>{last.name}</b>.
                </p>
                <a className="action" href={"/proyek/" + last.id}>
                  Lanjutkan riset <LineIcon name="arrowRight" />
                </a>
              </>
            ) : (
              <>
                <p>
                  Mulai dari ide, sumber bacaan, atau draf yang sudah kamu
                  tulis. Judul penelitian bisa menyusul.
                </p>
                <NewLinks />
              </>
            )}
          </div>
        </section>
      ) : (
        <div className="spread">
          <h1>{title}</h1>
          {!archived && <NewLinks />}
        </div>
      )}
      {home && !last ? (
        <div className="benefits">
          {(
            [
              [
                "bulb",
                "Mulai dari ide",
                "Catat minat dan masalah yang ingin kamu teliti.",
              ],
              [
                "books",
                "Bawa sumber",
                "Masukkan artikel yang menginspirasi penelitianmu.",
              ],
              [
                "paper",
                "Lanjutkan draf",
                "Tempel tulisan yang sudah ada ke bagian naskah.",
              ],
            ] as const
          ).map(([icon, label, body]) => (
            <section key={label}>
              <Art name={icon} size={40} />
              <h2>{label}</h2>
              <p>{body}</p>
            </section>
          ))}
        </div>
      ) : (
        <section className="card stack">
          {home ? (
            <div className="spread">
              <h2>Proyek terbaru</h2>
              <a href="/proyek" className="text">
                Semua proyek <LineIcon name="arrowRight" />
              </a>
            </div>
          ) : (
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
                <a
                  className="text"
                  href={archived ? "/proyek?arsip=1" : "/proyek"}
                >
                  Hapus pencarian
                </a>
              )}
            </form>
          )}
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
          {home ? (
            <a className="text" href="/proyek/baru">
              <LineIcon name="plus" />
              Buat proyek
            </a>
          ) : (
            nextCursor && (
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
            )
          )}
          {a.feedback}
        </section>
      )}
    </Shell>
  );
}
