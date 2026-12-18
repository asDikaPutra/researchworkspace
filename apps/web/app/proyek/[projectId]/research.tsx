"use client";
import { useEffect, useState, type ReactNode } from "react";
import { formatDateId, type WorkspaceUpdate } from "../api";
import { Art, LineIcon } from "../art";
import {
  areas,
  field,
  modules,
  useAction,
  type Area,
  type Context,
} from "../shell";
import { Tasks } from "./tasks";

type Change = WorkspaceUpdate["change"];
export function Editor({
  ctx,
  children,
  input,
  label,
  clear = false,
  initiallyDirty = false,
}: {
  ctx: Context;
  children: ReactNode;
  input: (data: FormData) => Change;
  label: string;
  clear?: boolean;
  initiallyDirty?: boolean;
}) {
  const a = useAction();
  const [dirty, mark] = useState(initiallyDirty);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return (
    <form
      className="stack"
      onChange={() => mark(true)}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const change = input(new FormData(form));
        void a.run(
          change,
          async (key) => {
            await ctx.save(change, key);
            if (clear) form.reset();
            mark(false);
          },
          "Perubahan tersimpan.",
        );
      }}
    >
      <fieldset disabled={a.busy} className="stack">
        {children}
      </fieldset>
      <div className="row">
        <button className="action" disabled={a.busy}>
          {a.busy ? "Menyimpan…" : label}
        </button>
        {dirty && !a.busy && <small>Belum disimpan</small>}
      </div>
      {(!dirty || a.failed) && a.feedback}
    </form>
  );
}
function Library({ ctx }: { ctx: Context }) {
  const [q, search] = useState("");
  const list = ctx.work.sources.filter((s) =>
    [s.title, s.author, s.doi]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <Editor
        ctx={ctx}
        clear
        label="Simpan sumber"
        input={(f) => ({
          kind: "source",
          title: field(f, "title"),
          author: field(f, "author"),
          ...(field(f, "doi") ? { doi: field(f, "doi") } : {}),
        })}
      >
        <label>
          Judul sumber
          <input name="title" required maxLength={500} />
        </label>
        <label>
          Penulis
          <input name="author" required maxLength={300} />
        </label>
        <label>
          DOI (opsional)
          <input
            name="doi"
            maxLength={256}
            pattern="10\.\d{4,9}/\S+"
            placeholder="10.…/…"
          />
        </label>
      </Editor>
      <h2>Koleksi ({ctx.work.sources.length})</h2>
      {ctx.work.sources.length > 0 && (
        <input
          type="search"
          aria-label="Cari sumber"
          placeholder="Cari judul, penulis, atau DOI"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {!list.length && (
        <p>
          {q
            ? "Sumber tidak ditemukan."
            : "Referensi yang kamu simpan akan muncul di sini."}
        </p>
      )}
      {list.map((s) => (
        <div className="item" key={s.id}>
          <b>{s.title}</b>
          <p>{s.author}</p>
          {s.doi && (
            <a
              className="text"
              href={"https://doi.org/" + s.doi}
              rel="noreferrer"
              target="_blank"
            >
              {s.doi}
            </a>
          )}
        </div>
      ))}
    </>
  );
}
const chapters = [
  "Pendahuluan",
  "Kajian pustaka",
  "Metode penelitian",
] as const;
function Manuscript({ ctx }: { ctx: Context }) {
  const sections = ctx.work.drafts.some((d) => d.chapter === "Draf awal")
    ? (["Draf awal", ...chapters] as const)
    : chapters;
  const [chapter, choose] = useState<(typeof sections)[number]>(sections[0]);
  const draft = ctx.work.drafts.find((d) => d.chapter === chapter);
  const [text, write] = useState(draft?.body ?? "");
  return (
    <>
      <label>
        Bagian naskah
        <select
          value={chapter}
          onChange={(e) => {
            if (
              text !== (draft?.body ?? "") &&
              !window.confirm(
                "Pindah bagian dan abaikan perubahan yang belum disimpan?",
              )
            )
              return;
            const name = e.target.value as typeof chapter;
            choose(name);
            write(ctx.work.drafts.find((d) => d.chapter === name)?.body ?? "");
          }}
        >
          {sections.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <Editor
        key={chapter}
        ctx={ctx}
        label="Simpan naskah"
        input={(f) => ({ kind: "draft", chapter, body: field(f, "body") })}
      >
        <label>
          {chapter}
          <textarea
            rows={13}
            name="body"
            maxLength={100000}
            required
            value={text}
            onChange={(e) => write(e.target.value)}
            placeholder="Tulis atau tempel draf bagian ini…"
          />
        </label>
        <small>
          {text.trim() ? text.trim().split(/\s+/).length : 0} kata{" "}
          {draft && " · Versi tersimpan " + draft.version}
        </small>
      </Editor>
      <a className="text" href={ctx.root + "/seminar"}>
        Periksa dan cetak naskah <LineIcon name="arrowRight" />
      </a>
    </>
  );
}
function Seminar({ ctx }: { ctx: Context }) {
  const { work: w, root } = ctx;
  const checks = [
    ["Topik", w.topic, "eksplorasi"],
    ["Referensi", w.sources.length, "pustaka"],
    ["Rancangan", w.question && w.method && w.objective, "rancangan"],
    ...chapters.map((c) => [
      c,
      w.drafts.find((d) => d.chapter === c),
      "naskah",
    ]),
  ] as const;
  return (
    <>
      <p>
        Periksa kembali isi tiap bagian bersama pembimbing. Tanda centang
        menunjukkan bagian yang sudah terisi.
      </p>
      {checks.map(([title, ready, key]) => (
        <a key={String(title)} className="spread pick" href={root + "/" + key}>
          <b>{String(title)}</b>
          <span>
            {ready ? (
              <>
                <LineIcon name="check" /> Terisi
              </>
            ) : (
              "Lengkapi"
            )}
          </span>
        </a>
      ))}
      {!!w.drafts.length && (
        <>
          <p>
            Cetak bab yang sudah disimpan beserta daftar sumber. Jika belum ada
            bab, Draf awal akan dicetak.
          </p>
          <button className="action" onClick={() => window.print()}>
            Cetak naskah
          </button>
          <article className="printout">
            <h1>{w.title || w.topic || ctx.project.name}</h1>
            <p>{ctx.session.name}</p>
            {(chapters.some((c) => w.drafts.some((d) => d.chapter === c))
              ? chapters
              : ["Draf awal"]
            ).map((c) => {
              const d = w.drafts.find((s) => s.chapter === c);
              return (
                d && (
                  <section key={c}>
                    <h2>{c}</h2>
                    <p className="preserve">{d.body}</p>
                  </section>
                )
              );
            })}
            {!!w.sources.length && <h2>Daftar sumber</h2>}
            {w.sources.map((s) => (
              <p key={s.id}>
                {[s.author, s.title, s.doi].filter(Boolean).join(". ")}
              </p>
            ))}
          </article>
        </>
      )}
    </>
  );
}
function Content({ ctx, area }: { ctx: Context; area: Area }) {
  const { work: w } = ctx;
  switch (area) {
    case "eksplorasi":
      return (
        <>
          <p>
            {w.entry === "idea" && !w.topic
              ? "Mulai dari masalah yang menarik perhatianmu. Siapa yang mengalaminya dan data apa yang bisa kamu jangkau?"
              : "Periksa apakah cakupan topik sesuai waktu, akses data, dan kebutuhan penelitian."}
          </p>
          <Editor
            ctx={ctx}
            label="Simpan topik"
            input={(f) => ({
              kind: "topic",
              topic: field(f, "topic"),
              reason: field(f, "reason"),
            })}
          >
            <label>
              Topik sementara
              <textarea
                name="topic"
                rows={3}
                defaultValue={w.topic ?? ""}
                maxLength={500}
                required
              />
            </label>
            <label>
              Alasan dan kelayakan
              <textarea
                name="reason"
                rows={5}
                defaultValue={w.reason ?? ""}
                maxLength={4000}
                required
                placeholder="Mengapa penting? Pertimbangkan waktu, objek, dan akses data."
              />
            </label>
          </Editor>
          <a href={ctx.root + "/profil"} className="text">
            Buka profil penelitian <LineIcon name="arrowRight" />
          </a>
        </>
      );
    case "pustaka":
      return <Library ctx={ctx} />;
    case "rancangan":
      return (
        <>
          {w.topic && <p>Topik · {w.topic}</p>}
          <Editor
            ctx={ctx}
            label="Simpan rancangan"
            input={(f) => ({
              kind: "design",
              question: field(f, "question"),
              objective: field(f, "objective"),
              method: field(f, "method"),
            })}
          >
            <label>
              Pertanyaan penelitian
              <textarea
                name="question"
                rows={3}
                maxLength={2000}
                required
                defaultValue={w.question ?? ""}
              />
            </label>
            <label>
              Tujuan penelitian
              <textarea
                name="objective"
                rows={3}
                maxLength={2000}
                required
                defaultValue={w.objective ?? ""}
              />
            </label>
            <label>
              Metode penelitian
              <textarea
                name="method"
                rows={5}
                maxLength={4000}
                required
                placeholder="Data, cara pengumpulan, dan teknik analisis"
                defaultValue={w.method ?? ""}
              />
            </label>
          </Editor>
        </>
      );
    case "naskah":
      return <Manuscript ctx={ctx} />;
    case "tinjauan":
      return (
        <>
          <Editor
            ctx={ctx}
            label="Simpan catatan"
            clear
            input={(f) => ({ kind: "note", body: field(f, "body") })}
          >
            <label>
              Catatan bimbingan
              <textarea
                name="body"
                rows={6}
                required
                maxLength={4000}
                placeholder="Catat arahan pembimbing, lalu tambahkan tugas revisi."
              />
            </label>
          </Editor>
          {w.notes.map((n) => (
            <div key={n.id} className="item">
              <small>{formatDateId(n.date)}</small>
              <p className="preserve">{n.body}</p>
            </div>
          ))}
        </>
      );
    case "seminar":
      return <Seminar ctx={ctx} />;
  }
}
export function ResearchArea({ area, ctx }: { area: Area; ctx: Context }) {
  const next = areas[areas.indexOf(area) + 1];
  return (
    <>
      <a href={ctx.root} className="text">
        ← Kembali ke Beranda
      </a>
      <div className="columns">
        <section className="card stack editor">
          <div className="group">
            <span className={"tile " + area}>
              <Art name={modules[area][1]} />
            </span>
            <h1>
              {area === "seminar" ? "Kesiapan seminar" : modules[area][2]}
            </h1>
          </div>
          <Content area={area} ctx={ctx} />
        </section>
        <div className="stack sidework">
          <Tasks area={area} ctx={ctx} />
          <a className="text" href={ctx.root + "/tugas"}>
            Lihat semua tugas <LineIcon name="arrowRight" />
          </a>
          {next && (
            <a className="action outline" href={ctx.root + "/" + next}>
              Ke {modules[next][0]} <LineIcon name="arrowRight" />
            </a>
          )}
        </div>
      </div>
    </>
  );
}
