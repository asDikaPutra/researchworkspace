"use client";
import {
  ApiError,
  createProject,
  changeWorkspace,
  extractContext,
  type Project,
  type SessionInfo,
  DEGREE_LABELS,
  LANGUAGE_LABELS,
  STAGE_LABELS,
  type NewProject,
} from "./api";
import { ContextAssistant } from "./context-assistant";
import { contextOf } from "./draft-context";
import { useResearchInput } from "./research-input";
import { Art, LineIcon } from "./art";
import { entries, type Entry } from "./entries";
import { ResumeProject, StartChoices, FirstFields } from "./first-project";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Progress, Recovery } from "./onboarding-recovery";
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

type Props = {
  session: SessionInfo;
  draft: boolean;
  firstProject?: boolean;
  recovery?: Recovery;
  close: () => void;
};

export function CreateProject(props: Props) {
  const { recovery, close } = props;
  const [saved, setSaved] = useState(() => recovery?.current);
  const [offer, setOffer] = useState(!!saved);
  if (offer && saved && recovery)
    return (
      <ResumeProject
        resume={() => setOffer(false)}
        restart={() => {
          recovery.clear();
          setSaved(undefined);
        }}
        later={() => {
          void recovery.save({ ...saved, deferred: true });
          close();
        }}
      />
    );
  return <ProjectForm {...props} resume={saved} />;
}

function ProjectForm({
  session,
  draft,
  firstProject = false,
  recovery,
  resume,
  close,
}: Props & { resume?: Progress }) {
  const action = useAction();
  const research = useResearchInput(undefined, resume);
  const [created, setCreated] = useState<Project>();
  // Keep the original receipt and payload if creation succeeded but its reply was lost.
  const preparation = useRef<NewProject | null>(null);
  const [destination, setDestination] = useState("");
  const [entry, setEntry] = useState<Entry | undefined>(resume?.entry);
  const [choosing, setChoosing] = useState(resume?.choosing ?? firstProject);
  const [degree, setDegree] = useState<NewProject["degree"]>(
    resume?.degree ?? "S1",
  );
  const [stage, setStage] = useState<NewProject["stage"] | undefined>(
    resume?.stage,
  );
  const [projectName, setProjectName] = useState(resume?.name ?? "");
  const [studyField, setStudyField] = useState(resume?.field ?? "");
  const [language, setLanguage] = useState<NewProject["language"]>(
    resume?.language ?? "id",
  );
  const [requestId] = useState(() => resume?.requestId ?? crypto.randomUUID());
  const [saved, setSaved] = useState<boolean>();
  const pending = useRef<Promise<boolean> | null>(null);
  const { manual, reattach } = research;
  useLayoutEffect(() => {
    if (!recovery || !entry || destination || created) return;
    const write = recovery.save({
      entry,
      choosing,
      degree,
      stage,
      name: projectName,
      field: studyField,
      language,
      manual,
      reattach,
      requestId,
    });
    pending.current = write;
    let mounted = true;
    void write.then((ok) => {
      if (mounted) setSaved(ok);
    });
    return () => {
      mounted = false;
    };
  }, [
    recovery,
    entry,
    choosing,
    degree,
    stage,
    projectName,
    studyField,
    language,
    manual,
    reattach,
    requestId,
    destination,
    created,
  ]);

  const suggestion = degree === "S1" ? "Skripsi pertamaku" : "Tesis pertamaku";
  const form = useRef<HTMLFormElement>(null);
  const withDraft = draft || entry === "draft";
  useLayoutEffect(() => {
    if (!firstProject) return;
    const dialog = form.current?.closest("dialog");
    if (!dialog) return;
    dialog.scrollTop = 0;
    const selector = choosing
      ? "[data-initial-focus]"
      : "input[name=degree]:checked";
    dialog.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }, [firstProject, choosing]);

  async function prepareProject() {
    if (created) return created;
    await pending.current;
    preparation.current ??= {
      name: projectName.trim() || suggestion,
      degree,
      language,
      stage: stage ?? (withDraft ? "proposal" : "explore"),
      ...(studyField.trim() ? { field: studyField.trim() } : {}),
      context: contextOf(manual),
    };
    try {
      const project = await createProject(
        session.csrfToken,
        preparation.current,
        requestId,
      );
      recovery?.clear();
      setCreated(project);
      return project;
    } catch (error) {
      if (error instanceof ApiError && error.status < 500)
        preparation.current = null;
      throw error;
    }
  }

  function leave() {
    if (created) location.assign("/proyek/" + created.id);
    else close();
  }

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
  const options = (
    <>
      <label>
        Bidang studi (opsional)
        <input
          name="field"
          value={studyField}
          onChange={(e) => setStudyField(e.target.value)}
          maxLength={120}
          placeholder="Misalnya, Pendidikan"
        />
      </label>
      <label>
        Bahasa naskah
        <select
          name="language"
          value={language}
          onChange={(e) =>
            setLanguage(e.target.value as NewProject["language"])
          }
        >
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
          value={stage ?? (withDraft ? "proposal" : "explore")}
          onChange={(e) => setStage(e.target.value as NewProject["stage"])}
        >
          {Object.entries(STAGE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
    </>
  );
  const name = session.name.trim().split(/\s+/)[0];
  return (
    <Modal
      title={
        choosing
          ? "Kamu sudah sampai mana?"
          : firstProject
            ? "Yuk, siapkan proyekmu!"
            : "Buat proyek penelitian"
      }
      className={
        firstProject ? "create-project first-project" : "create-project"
      }
      close={leave}
      locked={action.busy}
    >
      {firstProject ? (
        <div className="start-progress">
          {choosing ? (
            <>
              <Art name="wave" size={24} /> Hai, {name}!
            </>
          ) : (
            entry && (
              <>
                <Art name={entries[entry][0]} size={24} />
                {entries[entry][1]}
              </>
            )
          )}
          <span className="eyebrow">Langkah {choosing ? 1 : 2} dari 2</span>
        </div>
      ) : (
        <p id="project-hint">
          Gunakan nama sementara. Judul akhir bisa menyusul.
        </p>
      )}
      {choosing && (
        <StartChoices
          selected={entry}
          close={() => {
            if (recovery?.current)
              void recovery.save({ ...recovery.current, deferred: true });
            close();
          }}
          choose={(key) => {
            setEntry(key);
            setChoosing(false);
          }}
        />
      )}
      <form
        ref={form}
        hidden={choosing}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (choosing || research.blocked || action.busy) return;
          const f = new FormData(e.currentTarget);
          const input =
            entry && (created || preparation.current)
              ? {
                  kind: "start" as const,
                  entry,
                  context: {},
                  ...research.data,
                }
              : {
                  ...research.data,
                  name: field(f, "name") || (firstProject ? suggestion : ""),
                  ...(entry ? { entry } : {}),
                  degree: field(f, "degree") as NewProject["degree"],
                  stage: field(f, "stage") as NewProject["stage"],
                  language: field(f, "language") as NewProject["language"],
                  ...(field(f, "field") ? { field: field(f, "field") } : {}),
                };
          void action.run(input, async (key) => {
            // Finish the local checkpoint before a possible session redirect.
            await pending.current;
            let p: Project;
            if ("kind" in input) {
              p = await prepareProject();
              await changeWorkspace(
                p.id,
                session.csrfToken,
                {
                  baseVersion: 0,
                  change: input,
                },
                key,
              );
            } else {
              p = await createProject(
                session.csrfToken,
                input,
                firstProject ? requestId : key,
              );
            }
            recovery?.clear();
            const href =
              "/proyek/" +
              p.id +
              (entry
                ? "/" + entries[entry][3]
                : "/mulai" + (draft || research.hasFile ? "?jalur=draft" : ""));
            setDestination(href);
            location.assign(href);
          });
        }}
      >
        <fieldset className="stack" disabled={action.busy}>
          {created ? (
            <p className="success">
              Proyek <b>{created.name}</b> sudah dibuat. Cek konteks dan pilih
              Mulai riset untuk menyimpan perubahanmu.
            </p>
          ) : firstProject ? (
            <>
              <FirstFields
                degree={degree}
                setDegree={setDegree}
                suggestion={suggestion}
                name={projectName}
                setName={setProjectName}
              />
              <details
                className="extra-options"
                open={
                  !!(
                    resume?.field ||
                    resume?.stage ||
                    resume?.language === "en"
                  )
                }
              >
                <summary>Bidang studi, bahasa dan tahap riset</summary>
                <div className="pair">{options}</div>
              </details>
            </>
          ) : (
            <>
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
                {options}
              </div>
            </>
          )}
          {research.render(
            withDraft || (firstProject && reattach),
            firstProject && research.source && (
              <ContextAssistant
                draft={research.source}
                created={!!created}
                prepare={async (input, key) => {
                  const project = await prepareProject();
                  return extractContext(
                    project.id,
                    session.csrfToken,
                    input,
                    key,
                  );
                }}
                value={research.value}
                apply={research.applyQuotes}
              />
            ),
          )}
        </fieldset>
        {firstProject &&
          !created &&
          (!recovery || saved === false ? (
            <small className="warning" role="alert">
              Jawaban belum bisa disimpan di browser ini. Biarkan halaman tetap
              terbuka sampai proyek berhasil dibuat.
            </small>
          ) : (
            <small className="recovery-note" role="status">
              {saved
                ? "Jawaban tersimpan di browser ini. Bisa dilanjutkan dalam 7 hari."
                : "Menyimpan jawaban…"}
              {reattach && " Berkas dan hasil impor tidak ikut disimpan."}
            </small>
          ))}
        {created && (
          <small>
            Kalau kamu memilih Atur nanti, berkas dan perubahan yang belum
            disimpan perlu diisi ulang.
          </small>
        )}
        {action.feedback}
        <div className="spread create-actions">
          <button
            type="button"
            onClick={
              created ? leave : firstProject ? () => setChoosing(true) : close
            }
            disabled={action.busy || (firstProject && research.reading)}
            className="text"
          >
            {created ? "Atur nanti" : firstProject ? "Kembali" : "Batal"}
          </button>
          <button className="action" disabled={action.busy || research.blocked}>
            {action.busy
              ? "Menyimpan…"
              : firstProject
                ? "Mulai riset"
                : "Buat dan lanjutkan"}{" "}
            <LineIcon name="arrowRight" />
          </button>
        </div>
      </form>
    </Modal>
  );
}
