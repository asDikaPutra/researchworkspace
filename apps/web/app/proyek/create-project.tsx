"use client";
import {
  createProject,
  type SessionInfo,
  DEGREE_LABELS,
  LANGUAGE_LABELS,
  STAGE_LABELS,
  type NewProject,
} from "./api";
import { useResearchInput } from "./research-input";
import { LineIcon } from "./art";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Modal, useAction, field } from "./ui";

export const ProjectLauncher = createContext<
  ((mode: "proyek" | "draf") => void) | null
>(null);

export function CreateButton({
  draft = false,
  className,
  children,
}: {
  draft?: boolean;
  className: string;
  children: ReactNode;
}) {
  const open = useContext(ProjectLauncher);
  if (!open) throw new Error("CreateButton requires ProjectLauncher");
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      onClick={() => open(draft ? "draf" : "proyek")}
    >
      {children}
    </button>
  );
}

export function CreateProject({
  session,
  draft,
  close,
}: {
  session: SessionInfo;
  draft: boolean;
  close: () => void;
}) {
  const action = useAction();
  const research = useResearchInput();
  const [destination, setDestination] = useState("");
  // An editor with unsaved changes can prevent navigation after the API succeeds.
  if (destination)
    return (
      <Modal title="Proyek sudah dibuat" close={close}>
        <p>
          Proyek tersimpan. Kamu bisa melanjutkan persiapan sekarang atau
          membukanya nanti melalui pemilih proyek.
        </p>
        <div className="spread">
          <button className="text" onClick={close}>
            Tutup
          </button>
          <a className="action" href={destination}>
            Lanjutkan persiapan
          </a>
        </div>
      </Modal>
    );
  return (
    <Modal
      title="Buat proyek penelitian"
      className="create-project"
      close={close}
      locked={action.busy}
    >
      <p id="project-hint">
        Gunakan nama sementara. Judul akhir bisa menyusul.
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (research.blocked || action.busy) return;
          const f = new FormData(e.currentTarget);
          const input: NewProject = {
            ...research.data,
            name: field(f, "name"),
            degree: field(f, "degree") as NewProject["degree"],
            stage: field(f, "stage") as NewProject["stage"],
            language: field(f, "language") as NewProject["language"],
            ...(field(f, "field") ? { field: field(f, "field") } : {}),
          };
          void action.run(input, async (key) => {
            const p = await createProject(session.csrfToken, input, key);
            const href =
              "/proyek/" +
              p.id +
              "/mulai" +
              (draft || research.hasFile ? "?jalur=draft" : "");
            setDestination(href);
            location.assign(href);
          });
        }}
      >
        <fieldset className="stack" disabled={action.busy}>
          <label>
            Nama proyek
            <input
              name="name"
              data-initial-focus
              aria-describedby="project-hint"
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
          {research.render(draft)}
        </fieldset>
        {action.feedback}
        <div className="spread create-actions">
          <button
            type="button"
            onClick={close}
            disabled={action.busy}
            className="text"
          >
            Batal
          </button>
          <button className="action" disabled={action.busy || research.blocked}>
            {action.busy ? "Menyimpan…" : "Buat dan lanjutkan"}{" "}
            <LineIcon name="arrowRight" />
          </button>
        </div>
      </form>
    </Modal>
  );
}
