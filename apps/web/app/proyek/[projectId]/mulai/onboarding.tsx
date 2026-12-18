"use client";
import { useState } from "react";
import { Art, LineIcon } from "../../art";
import { ProjectFrame, useAction, type Context } from "../../shell";
import { MODE_LABELS, type Policy } from "../../api";
import { ContextAssistant } from "../../context-assistant";
import { ContextFields, useResearchInput } from "../../research-input";
import { PolicyForm } from "../policy";
const entries = {
  idea: [
    "bulb",
    "Belum tahu topiknya",
    "Mulai dari minat dan masalah yang kamu temui.",
    "eksplorasi",
  ],
  topic: [
    "compass",
    "Sudah punya topik",
    "Periksa ruang lingkup dan kelayakannya.",
    "eksplorasi",
  ],
  source: [
    "books",
    "Punya sumber bacaan",
    "Tambahkan referensi pertamamu ke Pustaka.",
    "pustaka",
  ],
  draft: [
    "paper",
    "Sudah punya draf",
    "Unggah draf atau lanjutkan tulisan di Naskah.",
    "naskah",
  ],
} as const;
function Setup({ ctx }: { ctx: Context }) {
  const [policy, confirm] = useState<Policy>();
  const research = useResearchInput(ctx.work);
  const imported = ctx.work.drafts.find((d) => d.chapter === "Draf awal");
  const [applied, markApplied] = useState(false);
  const source = imported?.body ?? research.source;
  const [entry, pick] = useState<keyof typeof entries>(
    ctx.work.entry ??
      (imported || new URLSearchParams(location.search).get("jalur") === "draft"
        ? "draft"
        : ctx.work.topic
          ? "topic"
          : "idea"),
  );
  const a = useAction();
  const canImport = entry === "draft" && !imported && !ctx.work.entry;
  const change = {
    kind: "start" as const,
    entry,
    ...(canImport || (applied && !ctx.work.entry) ? research.data : {}),
  };
  return (
    <section className="card stack narrow">
      <span className="eyebrow">Langkah 2 dari 2 · {ctx.project.name}</span>
      {!policy ? (
        <>
          <h1>Siapkan ruang kerjamu</h1>
          <PolicyForm ctx={ctx} onContinue={confirm} />
        </>
      ) : (
        <>
          <h1>Mulai dari mana?</h1>
          <p>
            {MODE_LABELS[policy.effectiveMode]} · Semua bagian bisa kamu buka
            kembali dari Beranda.
          </p>
          <fieldset className="pair" disabled={a.busy}>
            <legend className="sr">Pilih titik awal</legend>
            {(Object.keys(entries) as (keyof typeof entries)[]).map((key) => {
              const [icon, title, body] = entries[key];
              return (
                <label key={key} className="choice">
                  <input
                    type="radio"
                    name="entry"
                    checked={key === entry}
                    disabled={
                      key !== "draft" && (research.reading || research.hasFile)
                    }
                    onChange={() => pick(key)}
                  />
                  <Art name={icon} size={34} />
                  <b>{title}</b>
                  <p>{body}</p>
                </label>
              );
            })}
          </fieldset>
          {canImport && (
            <fieldset className="stack" disabled={a.busy}>
              {research.hasFile && (
                <small>Lepas draf untuk memilih titik awal lain.</small>
              )}
              {research.render(true)}
            </fieldset>
          )}
          {imported && (
            <p className="success">
              Draf awal tersimpan. Kamu bisa membukanya di Naskah.
            </p>
          )}
          {entry === "draft" &&
            !ctx.work.entry &&
            source &&
            policy.effectiveMode !== "manual" &&
            !a.busy && (
              <ContextAssistant
                key={source.length}
                ctx={ctx}
                draft={source}
                value={research.value}
                apply={(next) => {
                  research.apply(next);
                  markApplied(true);
                }}
              />
            )}
          {applied && imported && (
            <fieldset className="stack" disabled={a.busy}>
              <h2>Konteks riset</h2>
              <p>
                Periksa pilihanmu. Perubahan tersimpan saat kamu memilih Mulai
                riset.
              </p>
              <ContextFields
                value={research.value}
                change={research.apply}
                expanded
              />
            </fieldset>
          )}
          {a.feedback}
          <div className="spread">
            <button
              className="text"
              disabled={a.busy}
              onClick={() => confirm(undefined)}
            >
              Kembali
            </button>
            <button
              className="action"
              disabled={a.busy || (canImport && research.blocked)}
              onClick={() =>
                a.run(change, async (key) => {
                  await ctx.save(change, key);
                  location.assign(ctx.root + "/" + entries[entry][3]);
                })
              }
            >
              Mulai riset <LineIcon name="arrowRight" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function ProjectOnboarding({ projectId }: { projectId: string }) {
  return (
    <ProjectFrame projectId={projectId} section="mulai">
      {(ctx) => <Setup ctx={ctx} />}
    </ProjectFrame>
  );
}
