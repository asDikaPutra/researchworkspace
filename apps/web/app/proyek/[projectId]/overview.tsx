"use client";
import { useState } from "react";
import { Art, LineIcon } from "../art";
import { ProjectFrame, type Context, type Area } from "../shell";
import { MODE_LABELS, LANGUAGE_LABELS, STAGE_LABELS } from "../api";
import { Journey, pending, Tasks } from "./tasks";
import { ResearchArea } from "./research";
function Dashboard({ ctx }: { ctx: Context }) {
  const { session, project, work, root } = ctx;
  const next = pending(work);
  const count = work.tasks.length;
  const done = count - next.length;
  const percent = count ? Math.round((100 * done) / count) : 0;
  const [mentor, show] = useState(true);
  return (
    <>
      <section className="vista">
        <div>
          <h1>
            Halo, {session.name.trim().split(/\s+/)[0]}!{" "}
            <Art name="wave" size={34} />
          </h1>
          <p>
            Kamu sudah menyelesaikan{" "}
            <b>
              {done} dari {count} tugas
            </b>{" "}
            riset.
          </p>
          <div className="meter">
            <progress aria-label="Kemajuan riset" max={100} value={percent} />
            {percent}%
          </div>
          <a
            className="action"
            href={root + "/" + (next[0]?.area ?? "seminar")}
          >
            {next.length ? "Lanjutkan riset" : "Periksa kesiapan"}{" "}
            <LineIcon name="arrowRight" />
          </a>
        </div>
      </section>
      <div className="columns">
        <Journey ctx={ctx} />
        <div className="stack">
          <Tasks ctx={ctx} />
          {mentor ? (
            <section className="card mentor">
              <div className="spread">
                <h2>
                  <Art name="star" /> Mentor AI
                </h2>
                <button
                  aria-label="Tutup Mentor AI"
                  className="icon"
                  onClick={() => show(false)}
                >
                  <LineIcon name="x" size={17} />
                </button>
              </div>
              <p>
                {project.effectiveMode === "manual"
                  ? "Mode manual aktif. Kamu mengerjakan riset tanpa bantuan AI."
                  : "Izin proyek · " +
                    MODE_LABELS[project.effectiveMode] +
                    ". Periksa cakupan sesuai pedoman kampus."}
              </p>
              <a className="action outline" href={root + "/pengaturan#pedoman"}>
                Atur izin AI <LineIcon name="arrowRight" size={16} />
              </a>
            </section>
          ) : (
            <button className="text" onClick={() => show(true)}>
              Tampilkan Mentor AI
            </button>
          )}
          <a className="text" href={root + "/profil"}>
            Profil penelitian <LineIcon name="arrowRight" size={16} />
          </a>
        </div>
      </div>
    </>
  );
}
function Profile({ ctx }: { ctx: Context }) {
  const { work: w, project: p, root } = ctx;
  return (
    <section className="card stack">
      <h1>{p.name}</h1>
      <p>
        {[p.degree, p.field, LANGUAGE_LABELS[p.language], STAGE_LABELS[p.stage]]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {(
        [
          ["Topik", w.topic, "eksplorasi"],
          ["Alasan", w.reason, "eksplorasi"],
          ["Pertanyaan penelitian", w.question, "rancangan"],
          ["Tujuan", w.objective, "rancangan"],
          ["Metode", w.method, "rancangan"],
        ] as const
      ).map(([title, value, key]) => (
        <div className="item" key={title}>
          <h3>{title}</h3>
          <p className="preserve">{value}</p>
          <a className="text" href={root + "/" + key}>
            {value ? "Tinjau" : "Lengkapi"}{" "}
            <LineIcon name="arrowRight" size={16} />
          </a>
        </div>
      ))}
    </section>
  );
}
export function ProjectOverview({
  projectId,
  area = "ikhtisar",
}: {
  projectId: string;
  area?: "ikhtisar" | "tugas" | "profil" | Area;
}) {
  return (
    <ProjectFrame projectId={projectId} section={area}>
      {(ctx) =>
        area === "ikhtisar" ? (
          <Dashboard ctx={ctx} />
        ) : area === "profil" || area === "tugas" ? (
          <>
            <nav className="row tabs" aria-label="Ikhtisar">
              <a href={ctx.root}>Ikhtisar</a>
              <a
                aria-current={area === "tugas" ? "page" : undefined}
                href={ctx.root + "/tugas"}
              >
                Peta kerja
              </a>
              <a
                aria-current={area === "profil" ? "page" : undefined}
                href={ctx.root + "/profil"}
              >
                Profil penelitian
              </a>
            </nav>
            {area === "tugas" ? <Tasks all ctx={ctx} /> : <Profile ctx={ctx} />}
          </>
        ) : (
          <ResearchArea area={area} ctx={ctx} />
        )
      }
    </ProjectFrame>
  );
}
