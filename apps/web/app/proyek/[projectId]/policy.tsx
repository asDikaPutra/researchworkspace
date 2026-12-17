"use client";
import { useState } from "react";
import {
  getPolicy,
  setPolicy,
  MODE_LABELS,
  type Policy,
  type AiMode,
  type PolicyUpdate,
} from "../api";
import { field, useAction, useData, type Context } from "../shell";
export function PolicyForm({
  ctx,
  onContinue,
}: {
  ctx: Context;
  onContinue?: (policy: Policy) => void;
}) {
  const { project, session } = ctx;
  const [load] = useState(() => (s: AbortSignal) => getPolicy(project.id, s));
  const { data, error } = useData(load);
  const [updated, setUpdated] = useState<Policy>();
  const policy = updated ?? data;
  const [guidance, setGuidance] = useState(false);
  const a = useAction();
  if (!policy) return <p>{error || "Membuka pedoman…"}</p>;
  const guide = policy.guideline;
  const include = guidance || !!guide;
  return (
    <form
      className="stack"
      key={policy.policyVersion}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const next: PolicyUpdate = {
          confirm: true,
          baseVersion: policy.policyVersion,
          aiMode: include ? (field(f, "aiMode") as AiMode) : "manual",
        };
        if (include)
          next.guideline = {
            origin: field(f, "origin"),
            maximumMode: field(f, "maximumMode") as AiMode,
            rules: field(f, "rules"),
          };
        void a.run(
          next,
          async (key) => {
            const same =
              next.aiMode === policy.aiMode &&
              JSON.stringify(next.guideline) === JSON.stringify(guide);
            if (JSON.stringify(next.guideline) === JSON.stringify(guide))
              delete next.guideline;
            const saved = same
              ? policy
              : await setPolicy(project.id, session.csrfToken, next, key);
            setUpdated(saved);
            onContinue?.(saved);
          },
          "Preferensi tersimpan.",
        );
      }}
    >
      <div>
        <h2>Pedoman kampus dan AI</h2>
        <p>Mode aktif saat ini · {MODE_LABELS[policy.effectiveMode]}</p>
      </div>
      {!guide && (
        <label className="group">
          <input
            type="checkbox"
            checked={guidance}
            onChange={(e) => setGuidance(e.target.checked)}
          />
          Saya punya pedoman penggunaan AI
        </label>
      )}
      {include ? (
        <>
          <label>
            Nama atau sumber pedoman
            <input
              name="origin"
              defaultValue={guide?.origin}
              maxLength={120}
              required
            />
          </label>
          <label>
            Aturan kampus
            <textarea
              name="rules"
              rows={4}
              required
              maxLength={4000}
              defaultValue={guide?.rules}
            />
          </label>
          <div className="pair">
            {(["maximumMode", "aiMode"] as const).map((name) => (
              <label key={name}>
                {name === "maximumMode"
                  ? "Batas dari kampus"
                  : "Mode pilihanmu"}
                <select
                  name={name}
                  defaultValue={
                    name === "maximumMode" ? guide?.maximumMode : policy.aiMode
                  }
                >
                  {Object.entries(MODE_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p>
            Pilih mode sesuai izin kampus. Akses juga mengikuti batas institusi
            dan paket akun.
          </p>
          <label className="group">
            <input type="checkbox" required />
            Saya sudah memeriksa pedoman dan izin di atas.
          </label>
        </>
      ) : (
        <p>
          Tanpa pedoman, kamu bisa langsung menulis dalam mode manual. Pedoman
          dapat ditambahkan nanti di Pengaturan.
        </p>
      )}
      {a.feedback}
      <div className="row">
        <button className="action" disabled={a.busy}>
          {onContinue
            ? include
              ? "Konfirmasi pedoman"
              : "Lanjutkan tanpa AI"
            : "Simpan preferensi"}
        </button>
        {onContinue && (
          <a className="text" href={ctx.root}>
            Atur nanti
          </a>
        )}
      </div>
    </form>
  );
}
