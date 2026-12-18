"use client";
import { useState } from "react";
import type { Context } from "./shell";
import { ApiError, contextOptions, extractContext } from "./api";
import { fields, keys, type Key, type ResearchContext } from "./draft-context";
import { Modal, useAction, useData } from "./ui";
import { Art } from "./art";

type Props = {
  ctx: Context;
  draft: string;
  value: ResearchContext;
  apply: (next: ResearchContext) => void;
};
export function ContextAssistant(props: Props) {
  const [open, show] = useState(false);
  const [load] = useState(
    () => (signal: AbortSignal) => contextOptions(props.ctx.project.id, signal),
  );
  const { data } = useData(load);
  if (!data?.routes.length) return null;
  return (
    <>
      <button
        className="action outline context-assistant"
        type="button"
        aria-haspopup="dialog"
        onClick={() => show(true)}
      >
        <Art name="star" size={22} />
        Ekstrak konteks dengan AI
      </button>
      {open && <ExtractionDialog {...props} close={() => show(false)} />}
    </>
  );
}

function ExtractionDialog({
  ctx,
  draft,
  value,
  apply,
  close,
}: Props & { close: () => void }) {
  const [load] = useState(
    () => (signal: AbortSignal) => contextOptions(ctx.project.id, signal),
  );
  const { data, error } = useData(load);
  const [text, setText] = useState(() => draft.slice(0, 12000));
  const [route, choose] = useState("");
  const [consent, allow] = useState(false);
  const [uncertain, hold] = useState(false);
  const [result, setResult] = useState<ResearchContext>();
  const [selected, select] = useState<Key[]>([]);
  const action = useAction();
  const model = route || data?.routes[0] || "";
  const input = {
    text: text.trim(),
    route: model,
    consent: true as const,
    baseVersion: ctx.work.version,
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
      title={result ? "Tinjau usulan AI" : "Ekstrak konteks dengan AI"}
      className="extraction-dialog"
      close={close}
      locked={action.busy}
    >
      {result ? (
        <>
          <p>
            {matches.length
              ? "Pilih kutipan yang sesuai dengan penelitianmu. Periksa kembali sebelum menyimpan profil."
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
            Profil hanya berubah setelah kamu menyimpannya.
          </small>
          {action.feedback}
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
                    setResult(
                      await extractContext(
                        ctx.project.id,
                        ctx.session.csrfToken,
                        input,
                        key,
                      ),
                    );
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
              {action.busy ? "Membaca kutipan…" : "Ekstrak konteks"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
