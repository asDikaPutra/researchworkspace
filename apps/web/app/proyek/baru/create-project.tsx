"use client";
import {
  createProject,
  fetchSession,
  DEGREE_LABELS,
  LANGUAGE_LABELS,
  STAGE_LABELS,
  type NewProject,
} from "../api";
import { LineIcon } from "../art";
import { Shell, useData, useAction, field } from "../shell";
export function CreateProject() {
  const { data, waiting } = useData(fetchSession);
  const action = useAction();
  if (!data) return waiting;
  const draft = new URLSearchParams(location.search).get("jalur") === "draft";
  return (
    <Shell session={data} title="Buat proyek">
      <section className="card stack narrow">
        <span className="eyebrow">Langkah 1 dari 2</span>
        <h1>Buat proyek penelitian</h1>
        <p>Gunakan nama sementara. Kamu bisa menentukan judul akhir nanti.</p>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const input: NewProject = {
              name: field(f, "name"),
              degree: field(f, "degree") as NewProject["degree"],
              stage: field(f, "stage") as NewProject["stage"],
              language: field(f, "language") as NewProject["language"],
              ...(field(f, "field") ? { field: field(f, "field") } : {}),
            };
            void action.run(input, async (key) => {
              const p = await createProject(data.csrfToken, input, key);
              location.assign(
                "/proyek/" + p.id + "/mulai" + (draft ? "?jalur=draft" : ""),
              );
            });
          }}
        >
          <label>
            Nama proyek
            <input
              name="name"
              placeholder="Misalnya, Skripsi pendidikan"
              required
              pattern=".*\S.*"
              maxLength={140}
            />
          </label>
          <div className="pair">
            <label>
              Jenjang
              <select name="degree">
                {Object.entries(DEGREE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Bidang studi (opsional)
              <input
                name="field"
                maxLength={120}
                placeholder="Misalnya, Pendidikan"
              />
            </label>
            <label>
              Bahasa naskah
              <select name="language">
                {Object.entries(LANGUAGE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tahap penelitian
              <select
                name="stage"
                defaultValue={draft ? "proposal" : "explore"}
              >
                {Object.entries(STAGE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {action.feedback}
          <div className="spread">
            <a href="/proyek" className="text">
              Batal
            </a>
            <button className="action" disabled={action.busy}>
              Lanjutkan <LineIcon name="arrowRight" />
            </button>
          </div>
        </form>
      </section>
    </Shell>
  );
}
