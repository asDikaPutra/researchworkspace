"use client";
import { useState } from "react";
import {
  updateProject,
  STAGE_LABELS,
  PLAN_STATE_LABELS,
  MODE_LABELS,
  formatDateId,
  fetchEntitlements,
  type ProjectStage,
} from "../../api";
import {
  ProjectFrame,
  Modal,
  field,
  useAction,
  useData,
  type Context,
} from "../../shell";
import { PolicyForm } from "../policy";
function Settings({ ctx }: { ctx: Context }) {
  const { project: p, session, root } = ctx;
  const [confirm, ask] = useState(false);
  const a = useAction();
  const { data, error } = useData(fetchEntitlements);
  function update(name: string, stage: ProjectStage, archived: boolean) {
    const patch = { baseVersion: p.version, name, stage, archived };
    return a.run(patch, async (key) => {
      await updateProject(p.id, session.csrfToken, patch, key);
      location.assign(archived ? "/beranda?panel=arsip" : root);
    });
  }
  return (
    <div className="stack narrow">
      <div className="spread">
        <h1>Pengaturan proyek</h1>
        <a className="text" href={root}>
          Ke Beranda
        </a>
      </div>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void update(
            field(f, "name"),
            field(f, "stage") as ProjectStage,
            false,
          );
        }}
      >
        <label>
          Nama proyek
          <input name="name" required defaultValue={p.name} maxLength={140} />
        </label>
        <label>
          Tahap penelitian
          <select name="stage" defaultValue={p.stage}>
            {Object.entries(STAGE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {!confirm && a.feedback}
        <button className="action" disabled={a.busy}>
          Simpan perubahan
        </button>
      </form>
      <section id="pedoman" className="card stack">
        <PolicyForm ctx={ctx} />
        {data ? (
          <div className="item">
            <h3>Status paket · {PLAN_STATE_LABELS[data.state]}</h3>
            {data.operations.length > 0 && (
              <p>
                Bantuan yang diizinkan paket ·{" "}
                {data.operations.map((op) => MODE_LABELS[op]).join(", ")}
              </p>
            )}
            {data.quota && (
              <p>
                Tersisa {data.quota.available} dari {data.quota.allowance} unit
                hingga {formatDateId(data.quota.endsAt)}.
              </p>
            )}
          </div>
        ) : (
          <p>{error}</p>
        )}
      </section>
      <section className="card stack">
        <h2>Arsip proyek</h2>
        <p>
          Proyek yang diarsipkan bisa kamu pulihkan dari tab Arsip di Proyek
          saya.
        </p>
        <button className="action outline" onClick={() => ask(true)}>
          Arsipkan proyek
        </button>
      </section>
      {confirm && (
        <Modal title="Arsipkan proyek?" close={() => ask(false)}>
          <p>{p.name} akan dipindahkan dari daftar proyek aktif.</p>
          {a.feedback}
          <div className="spread">
            <button className="text" onClick={() => ask(false)}>
              Batal
            </button>
            <button
              disabled={a.busy}
              className="action"
              onClick={() => update(p.name, p.stage, true)}
            >
              Ya, arsipkan
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function ProjectSettings({ projectId }: { projectId: string }) {
  return (
    <ProjectFrame projectId={projectId} section="pengaturan">
      {(ctx) => <Settings ctx={ctx} />}
    </ProjectFrame>
  );
}
