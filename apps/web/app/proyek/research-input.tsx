"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Progress } from "./onboarding-recovery";
import type { Workspace } from "./api";
import { Art, LineIcon } from "./art";
import {
  contextOf,
  detectContext,
  fields,
  keys,
  type ResearchContext,
  type Key,
} from "./draft-context";

export function ContextFields({
  value,
  change,
  detected = {},
  suggested = {},
  expanded = false,
}: {
  value: ResearchContext;
  change: (next: ResearchContext) => void;
  detected?: ResearchContext;
  suggested?: ResearchContext;
  expanded?: boolean;
}) {
  function input(k: Key) {
    const [label, max, placeholder] = fields[k];
    return (
      <label key={k}>
        <span>
          {label}{" "}
          {suggested[k] && suggested[k] === value[k] ? (
            <span className="from-draft">Kutipan AI</span>
          ) : (
            detected[k] &&
            detected[k] === value[k] && (
              <span className="from-draft">Dari draf</span>
            )
          )}
        </span>
        <textarea
          name={k}
          rows={k === "topic" || k === "title" ? 2 : 3}
          maxLength={max}
          placeholder={placeholder}
          value={value[k] ?? ""}
          onChange={(e) => change({ ...value, [k]: e.target.value })}
        />
      </label>
    );
  }
  const more = keys.slice(4);
  return (
    <div className="stack research-fields">
      {keys.slice(0, 4).map(input)}
      <details
        open={expanded || more.some((k) => !!detected[k] || !!suggested[k])}
      >
        <summary>Detail penelitian lainnya</summary>
        <div className="stack">{more.map(input)}</div>
      </details>
    </div>
  );
}

type Imported = {
  name: string;
  text: string;
  detected: ResearchContext;
  tooLong: Key[];
};
export function useResearchInput(initial?: Workspace, resume?: Progress) {
  const [manual, setManual] = useState<ResearchContext>(() =>
    initial ? contextOf(initial) : (resume?.manual ?? {}),
  );
  const [recoverable, setRecoverable] = useState(manual);
  const [suggested, setSuggested] = useState<ResearchContext>({});
  const [file, setFile] = useState<Imported>();
  const [keep, setKeep] = useState(true);
  const [reviewed, review] = useState(false);
  const [busy, loading] = useState(false);
  const [error, warn] = useState("");
  const [open, toggle] = useState(
    !!resume && Object.keys(resume.manual).length > 0,
  );
  const [needsFile, setNeedsFile] = useState(resume?.reattach ?? false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const value = { ...file?.detected, ...manual, ...suggested };
  const context = contextOf(value);
  const count = Object.keys(context).length;
  const data = {
    ...(count || initial ? { context } : {}),
    ...(file && keep ? { draftText: file.text } : {}),
  };
  async function choose(input: File) {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    loading(true);
    warn("");
    try {
      const { readDraft, DraftError } = await import("./read-draft");
      const text = await readDraft(input, request.signal).catch((e) => {
        if (e instanceof DraftError) throw e;
        throw new DraftError(
          "Draf tidak terbaca. Coba berkas lain yang tidak terkunci atau isi sendiri.",
        );
      });
      if (request.signal.aborted) return;
      const result = detectContext(text);
      setNeedsFile(false);
      setFile({
        name: input.name,
        text,
        detected: result.context,
        tooLong: result.tooLong,
      });
      review(false);
      setKeep(true);
      toggle(true);
    } catch (e) {
      if (!request.signal.aborted)
        warn(
          e instanceof Error && e.name === "DraftError"
            ? e.message
            : "Berkas tidak dapat dibaca. Coba lagi atau isi secara manual.",
        );
    } finally {
      if (!request.signal.aborted) loading(false);
    }
  }
  function edit(next: ResearchContext) {
    const updated = { ...manual };
    const quotes = { ...suggested };
    // An edited suggestion may still contain imported text, even after
    // detaching the file. Only persist fields that started as manual input.
    const safe = { ...recoverable };
    for (const k of keys) {
      if (next[k] === value[k]) continue;
      updated[k] = next[k];
      delete quotes[k];
      if (!next[k] || !value[k] || value[k] === recoverable[k])
        safe[k] = next[k];
    }
    setSuggested(quotes);
    setRecoverable(safe);
    setManual(updated);
    review(false);
  }
  const upload = (
    <div className="stack draft-import">
      {needsFile && (
        <div className="stack">
          <p>
            Untuk menjaga privasimu, berkas dan hasil impornya tidak ikut
            tersimpan. Pilih lagi drafmu dan tinjau isinya sebelum lanjut.
          </p>
          <button
            type="button"
            className="text"
            onClick={() => setNeedsFile(false)}
          >
            Lanjut tanpa berkas
          </button>
        </div>
      )}
      {file ? (
        <div className="spread">
          <Art name="paper" size={30} />
          <div className="grow">
            <b>{file.name}</b>
            <small>
              {file.text.length.toLocaleString("id-ID")} karakter terbaca
            </small>
          </div>
          <button
            type="button"
            className="text"
            onClick={() => {
              setFile(undefined);
              setSuggested({});
              warn("");
              review(false);
            }}
          >
            Lepas draf
          </button>
        </div>
      ) : (
        <label className="draft-picker">
          <Art name="paper" size={32} />
          <span className="grow">
            {busy ? "Membaca draf…" : "Unggah draf"}
            <small>PDF berteks, DOCX, atau TXT · Maks. 10 MB</small>
          </span>
          <span className="draft-browse">Pilih berkas</span>
          <input
            type="file"
            aria-label="Unggah draf"
            accept=".pdf,.docx,.txt"
            disabled={busy}
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.target.value = "";
              if (selected) void choose(selected);
            }}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      {!file && (
        <small>
          Berkas dibaca dulu di perangkatmu. Kalau AI tersedia, kamu bisa
          memilih teks yang ingin dikirim dan meninjaunya sebelum lanjut.
        </small>
      )}
    </div>
  );
  function render(draft: boolean, assistant?: ReactNode) {
    const detected = keys.filter(
      (k) => file?.detected[k] && manual[k] === undefined,
    );
    return (
      <div className="stack research-input">
        {draft && upload}
        {file && assistant}
        <div className="context-box">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => toggle(!open)}
            className="context-toggle"
          >
            <Art name="compass" size={28} />
            <span className="grow">
              Konteks riset{" "}
              <small>
                {count
                  ? count + " dari " + keys.length + " isian terisi"
                  : "Opsional · Bisa dilengkapi nanti"}
              </small>
            </span>
            <LineIcon name="chevronDown" size={18} />
          </button>
          {open && (
            <div className="stack context-content">
              {!draft && upload}
              {file && (
                <>
                  <p role="status">
                    {Object.keys(suggested).length
                      ? "Kutipan pilihanmu sudah masuk. Cek lagi sebelum lanjut, ya!"
                      : detected.length
                        ? detected.length +
                          " isian diambil dari draf. Periksa dan perbaiki bila perlu."
                        : "Tidak ada isian baru yang dikenali. Lengkapi bagian yang kamu ketahui."}
                  </p>
                  {file.tooLong.length > 0 && (
                    <p className="warning">
                      Ringkas bagian yang terlalu panjang secara manual (
                      {file.tooLong.map((k) => fields[k][0]).join(", ")}).
                    </p>
                  )}
                  <details>
                    <summary>Lihat teks draf</summary>
                    <p className="preserve draft-preview">{file.text}</p>
                  </details>
                  <label className="group">
                    <input
                      type="checkbox"
                      checked={keep}
                      onChange={(e) => {
                        setKeep(e.target.checked);
                        review(false);
                      }}
                    />
                    Simpan teks di Naskah sebagai “Draf awal”
                  </label>
                </>
              )}
              <ContextFields
                value={value}
                change={edit}
                detected={file?.detected}
                suggested={suggested}
              />
            </div>
          )}
        </div>
        {file && (
          <label className="group review-context">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => review(e.target.checked)}
            />
            Saya sudah meninjau isian dan menyetujui penyimpanan
            {keep ? " konteks dan teks draf." : " konteks saja."}
          </label>
        )}
      </div>
    );
  }
  return {
    render,
    value,
    apply(next: ResearchContext) {
      edit(next);
      toggle(true);
    },
    applyQuotes(next: ResearchContext) {
      // Keep selected quotes separate from manual answers and local recovery.
      const quotes = { ...suggested };
      for (const key of keys)
        if (next[key] !== value[key]) quotes[key] = next[key];
      setSuggested(quotes);
      review(false);
      toggle(true);
    },
    source: file?.text,
    data,
    manual: recoverable,
    reattach: needsFile || busy || !!file,
    blocked: needsFile || busy || (!!file && !reviewed),
    hasFile: !!file,
    reading: busy,
  };
}
