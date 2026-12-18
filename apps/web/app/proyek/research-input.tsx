"use client";
import { useEffect, useRef, useState } from "react";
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
  expanded = false,
}: {
  value: ResearchContext;
  change: (next: ResearchContext) => void;
  detected?: ResearchContext;
  expanded?: boolean;
}) {
  function input(k: Key) {
    const [label, max, placeholder] = fields[k];
    return (
      <label key={k}>
        <span>
          {label}{" "}
          {detected[k] && detected[k] === value[k] && (
            <span className="from-draft">Dari draf</span>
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
      <details open={expanded || more.some((k) => !!detected[k])}>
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
export function useResearchInput(initial?: Workspace) {
  const [manual, setManual] = useState<ResearchContext>(() =>
    initial ? contextOf(initial) : {},
  );
  const [file, setFile] = useState<Imported>();
  const [keep, setKeep] = useState(true);
  const [reviewed, review] = useState(false);
  const [busy, loading] = useState(false);
  const [error, warn] = useState("");
  const [open, toggle] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const value = { ...file?.detected, ...manual };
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
    for (const k of keys) if (next[k] !== value[k]) updated[k] = next[k];
    setManual(updated);
    review(false);
  }
  const upload = (
    <div className="stack draft-import">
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
          Berkas dibaca di perangkatmu tanpa AI. Hanya teks dan isian yang kamu
          setujui yang disimpan. Jika paketmu mendukungnya, kamu bisa memilih
          ekstraksi AI saat persiapan proyek.
        </small>
      )}
    </div>
  );
  function render(draft: boolean) {
    const detected = keys.filter(
      (k) => file?.detected[k] && manual[k] === undefined,
    );
    return (
      <div className="stack research-input">
        {draft && upload}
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
                    {detected.length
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
    source: file?.text,
    data,
    blocked: busy || (!!file && !reviewed),
    hasFile: !!file,
    reading: busy,
  };
}
