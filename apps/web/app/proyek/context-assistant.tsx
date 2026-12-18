"use client";
import { useRef, useState } from "react";
import type { Context } from "./shell";
import {
  ApiError,
  contextOptions,
  extractContext,
  type ContextExtraction,
} from "./api";
import { fields, keys, type Key, type ResearchContext } from "./draft-context";
import { Modal, useAction, useData } from "./ui";
import { Art } from "./art";

type Review = {
  draft: string;
  value: ResearchContext;
  apply: (next: ResearchContext) => void;
};
type Run = (input: ContextExtraction, key: string) => Promise<ResearchContext>;
type Props = Review & ({ ctx: Context } | { prepare: Run; created: boolean });

export function ContextAssistant(props: Props) {
  const onboarding = "prepare" in props;
  const projectId = onboarding ? undefined : props.ctx.project.id;
  const [open, show] = useState(false);
  const [manual, skip] = useState(false);
  const [load] = useState(
    () => (signal: AbortSignal) => contextOptions(projectId, signal),
  );
  const { data, error } = useData(load);
  // Keep a successful review in this upload only. Reopening it costs no units.
  const [review, remember] = useState<{
    model: string;
    quotes: ResearchContext;
  }>();
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  if (!review && (!data?.routes.length || (onboarding && !data.available))) {
    if (!onboarding) return null;
    return (
      <small role="status" className="ai-availability">
        {error
          ? "Kuota AI belum bisa diperiksa. Kamu tetap bisa mengisi sendiri."
          : !data
            ? "Mengecek pilihan AI…"
            : !data.routes.length
              ? "AI belum tersedia untuk akun ini. Kamu bisa memeriksa isian sendiri."
              : "Kuota AI habis. Kamu tetap bisa mengisi sendiri."}
      </small>
    );
  }
  const button = (
    <button
      className="action outline context-assistant"
      type="button"
      aria-haspopup="dialog"
      onClick={() => show(true)}
    >
      <Art name="star" size={22} />
      {review
        ? "Lihat lagi usulan AI"
        : onboarding && !manual
          ? "Ya, bantu aku!"
          : "Ekstrak konteks dengan AI"}
    </button>
  );
  const run: Run = async (input, key) => {
    // Reuse the receipt even when a lost response led to closing the dialog.
    const signature = JSON.stringify(input);
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key };
    const receipt = attempt.current.key;
    const quotes = await (onboarding
      ? props.prepare(input, receipt)
      : extractContext(
          props.ctx.project.id,
          props.ctx.session.csrfToken,
          input,
          receipt,
        ));
    if (onboarding) remember({ model: input.route, quotes });
    attempt.current = null;
    return quotes;
  };
  return (
    <>
      {onboarding && !manual && !review ? (
        <div className="ai-invite stack">
          <strong>Boleh aku bantu pahami risetmu?</strong>
          <p>
            AI bisa mencari kutipan tentang topik, tujuan, dan metode. Kamu yang
            pilih mana yang cocok.
          </p>
          <small>
            1 unit tinjauan · Tersisa {data?.available}. Cek teks dulu sebelum
            dikirim.
          </small>
          <div className="row">
            {button}
            <button type="button" className="text" onClick={() => skip(true)}>
              Isi sendiri
            </button>
          </div>
        </div>
      ) : (
        button
      )}
      {open && (
        <ExtractionDialog
          {...props}
          run={run}
          review={review}
          close={() => show(false)}
        />
      )}
    </>
  );
}

function ExtractionDialog(
  props: Props & {
    run: Run;
    review?: { model: string; quotes: ResearchContext };
    close: () => void;
  },
) {
  const { draft, value, apply, close, review } = props;
  const onboarding = "prepare" in props;
  const creating = onboarding && !props.created;
  const [load] = useState(
    () => (signal: AbortSignal) =>
      contextOptions(onboarding ? undefined : props.ctx.project.id, signal),
  );
  const { data, error } = useData(load);
  const [text, setText] = useState(() => draft.slice(0, 12000));
  const [route, choose] = useState("");
  const [consent, allow] = useState(false);
  const [uncertain, hold] = useState(false);
  const [result, setResult] = useState<ResearchContext | undefined>(
    review?.quotes,
  );
  const [selected, select] = useState<Key[]>([]);
  const action = useAction();
  const model = review?.model || route || data?.routes[0] || "";
  const input = {
    text: text.trim(),
    route: model,
    consent: true as const,
    baseVersion: onboarding ? 0 : props.ctx.work.version,
  };
  const ready =
    !!data &&
    !!model &&
    consent &&
    !uncertain &&
    !action.busy &&
    input.text.length >= 30;
  const comparable = (s?: string) =>
    s?.trim().replace(/\s+/g, " ").replace(/\.$/, "");
  const matches = keys.filter(
    (k) => result?.[k] && comparable(result[k]) !== comparable(value[k]),
  );
  return (
    <Modal
      key={result ? "review" : "preview"}
      title={result ? "Tinjau usulan AI" : "Ekstrak konteks dengan AI"}
      className="extraction-dialog"
      close={close}
      locked={action.busy}
    >
      {result ? (
        <>
          <p>
            {matches.length
              ? "Pilih kutipan yang sesuai dengan penelitianmu. Periksa kembali sebelum menyimpan konteks."
              : "Kutipan yang ditemukan sudah sesuai dengan isianmu."}
          </p>
          {matches.map((k) => (
            <label className="quote-choice" key={k}>
              <span className="row">
                <input
                  type="checkbox"
                  checked={selected.includes(k)}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...selected, k]
                        : selected.filter((item) => item !== k),
                    )
                  }
                />
                {fields[k][0]}
              </span>
              {value[k] && <small>Isian saat ini · {value[k]}</small>}
              <span className="context-quote">“{result[k]}”</span>
            </label>
          ))}
          <small>{model} · 1 unit tinjauan digunakan</small>
          <div className="spread">
            <button className="text" type="button" onClick={close}>
              Tutup
            </button>
            {!!matches.length && (
              <button
                type="button"
                className="action"
                disabled={!selected.length}
                onClick={() => {
                  const next = { ...value };
                  for (const k of selected) next[k] = result[k];
                  apply(next);
                  close();
                }}
              >
                Gunakan pilihan ({selected.length})
              </button>
            )}
          </div>
        </>
      ) : !data ? (
        <p role="status">{error || "Memeriksa model dan kuota…"}</p>
      ) : !model || !data.available ? (
        <p role="status">
          {!model
            ? "Model AI belum tersedia untuk proyek ini."
            : "Kuota tinjauan sudah habis."}{" "}
          Kamu bisa melanjutkan dengan isian yang ada.
        </p>
      ) : (
        <>
          <p>
            Pilih bagian yang menjelaskan masalah, tujuan, dan metode. Hapus
            identitas pribadi, data mentah responden, serta informasi rahasia.
          </p>
          {creating && (
            <p className="ai-notice">
              Saat kamu menekan <b>Buat proyek dan ekstrak</b>, detail proyek
              dan isian manualmu disimpan lebih dulu. Proyek tetap ada jika AI
              gagal. Teks draf masuk ke Naskah hanya jika kamu menyetujuinya
              saat Mulai riset.
            </p>
          )}
          <fieldset className="stack" disabled={action.busy || uncertain}>
            <label>
              Model yang menerima teks
              <select
                value={model}
                onChange={(e) => {
                  choose(e.target.value);
                  allow(false);
                }}
              >
                {data.routes.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Teks yang akan dikirim
              <textarea
                rows={8}
                value={text}
                maxLength={12000}
                placeholder="Tempel bagian draf yang ingin diperiksa…"
                onChange={(e) => {
                  setText(e.target.value);
                  allow(false);
                }}
              />
              <small>
                {input.text.length.toLocaleString("id-ID")} / 12.000 karakter ·
                Minimal 30 karakter
              </small>
            </label>
            {draft.length > 12000 && (
              <small>
                Pratinjau dimulai dari 12.000 karakter pertama. Ganti dengan
                bagian lain bila perlu.
              </small>
            )}
            <label className="group">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => allow(e.target.checked)}
              />
              Saya setuju mengirim teks di atas ke {model} dan menyimpan usulan
              yang terverifikasi.
            </label>
          </fieldset>
          <small>
            1 unit per hasil terverifikasi · Tersedia {data.available} unit.
            Hanya kutipan yang kamu pilih yang akan masuk ke isian.
          </small>
          {action.feedback}
          {onboarding && action.failed && (
            <small>
              {props.created ? "Proyekmu sudah dibuat. " : ""}Kamu bisa tutup
              jendela ini dan lanjut mengisi sendiri.
            </small>
          )}
          <div className="spread">
            <button
              type="button"
              className="text"
              disabled={action.busy}
              onClick={close}
            >
              Batal
            </button>
            <button
              type="button"
              className="action"
              disabled={!ready}
              onClick={() =>
                action.run(input, async (key) => {
                  try {
                    setResult(await props.run(input, key));
                  } catch (e) {
                    if (
                      e instanceof ApiError &&
                      e.code === "extraction_unknown"
                    )
                      hold(true);
                    throw e;
                  }
                })
              }
            >
              {action.busy
                ? "Membaca kutipan…"
                : creating
                  ? "Buat proyek dan ekstrak"
                  : "Ekstrak konteks"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
