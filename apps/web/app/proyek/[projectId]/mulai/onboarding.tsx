"use client";
import { useState } from "react";
import { Art, LineIcon } from "../../art";
import { ProjectFrame, useAction, type Context } from "../../shell";
import { MODE_LABELS, type Policy } from "../../api";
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
    "Tempel tulisan per bagian di Naskah.",
    "naskah",
  ],
} as const;
function Setup({ ctx }: { ctx: Context }) {
  const [policy, confirm] = useState<Policy>();
  const [entry, pick] = useState<keyof typeof entries>(
    ctx.work.entry ??
      (new URLSearchParams(location.search).get("jalur") === "draft"
        ? "draft"
        : "idea"),
  );
  const a = useAction();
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
            kembali dari Ikhtisar.
          </p>
          <fieldset className="pair">
            <legend className="sr">Pilih titik awal</legend>
            {(Object.keys(entries) as (keyof typeof entries)[]).map((key) => {
              const [icon, title, body] = entries[key];
              return (
                <label key={key} className="choice">
                  <input
                    type="radio"
                    name="entry"
                    checked={key === entry}
                    onChange={() => pick(key)}
                  />
                  <Art name={icon} size={34} />
                  <b>{title}</b>
                  <p>{body}</p>
                </label>
              );
            })}
          </fieldset>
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
              disabled={a.busy}
              onClick={() =>
                a.run(entry, async (key) => {
                  await ctx.save({ kind: "start", entry }, key);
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
