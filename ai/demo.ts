import { simulate } from "./policy.ts";
import type { Attempt, Route, Request, State, Assessment } from "./policy.ts";

export const scenarios = [
  ["ready", "Bukti sesuai dan draf siap ditinjau"],
  ["manual", "Pedoman kampus hanya mengizinkan mode manual"],
  ["review", "Tinjauan berupa pertanyaan"],
  ["metadata", "Hanya metadata jurnal yang tersedia"],
  ["causal", "Korelasi diubah menjadi sebab-akibat"],
  ["wrong", "Kutipan mengarah ke halaman yang salah"],
  ["fallback", "A menolak sebelum memproses, B diizinkan"],
  ["private", "A menolak, B tidak diizinkan"],
  ["timeout", "A tidak memberi kepastian setelah pengiriman"],
  ["changed", "Keputusan penelitian berubah saat AI bekerja"],
  ["deleted", "Sumber dihapus saat AI bekerja"],
  ["quota", "Kuota pelanggan habis"],
];

export function fixture() {
  const scope = { tenant: "demo", project: "rani" };
  const request: Request = {
    ...scope,
    operation: "draft",
    policy: 1,
    revision: 4,
    decisions: 2,
    sourceIds: ["A"],
    sections: ["intro"],
    promptVersion: "draft@1",
  };
  const state: State = {
    ...scope,
    mode: "draft",
    guidelines: "draft",
    authorized: true,
    policy: 1,
    revision: 4,
    decisions: 2,
    entitled: true,
    quota: 1,
    budget: 100,
    allowed: ["A", "B"],
    cancelled: false,
    sources: [
      {
        ...scope,
        id: "e1",
        source: "A",
        version: 1,
        locator: "PDF 6 / cetak 4",
        quote:
          "Pada sampel satu fakultas, kemudahan penggunaan berkorelasi positif dengan niat memakai perpustakaan digital.",
        access: "full",
        available: true,
      },
    ],
  };
  const routes: Route[] = ["A", "B", "C"].map((name, i) => ({
    name,
    priority: i,
    enabled: true,
    privacyApproved: true,
    evaluated: true,
    operations: ["review", "draft"],
    estimate: 40 + i * 10,
  }));
  return { request, state, routes };
}

export function scenario(key: string) {
  if (!scenarios.some(([k]) => k === key)) throw new Error("Unknown scenario");
  const { state, request, routes } = fixture();
  if (key === "manual") state.guidelines = "manual";
  if (key === "review") {
    state.mode = "review";
    request.operation = "review";
    request.promptVersion = "review@1";
  }
  if (key === "metadata") state.sources[0].access = "metadata";
  if (key === "private") state.allowed = ["A"];
  if (key === "quota") state.quota = 0;
  const assessment: Assessment = key === "causal" ? "partial" : "full";
  return simulate(
    request,
    () => state,
    routes,
    (name, refs): Attempt => {
      if (name === "A" && ["fallback", "private"].includes(key))
        return { kind: "refused_before_processing" };
      if (key === "timeout") return { kind: "unknown" };
      if (key === "deleted") state.sources[0].available = false;
      if (key === "changed") state.decisions++;
      if (key === "wrong") refs[0].locator = "PDF 66";
      if (key === "review")
        return {
          kind: "completed",
          result: {
            kind: "review",
            question:
              "Apakah desain survei ini dapat membuktikan hubungan sebab-akibat?",
          },
        };
      const text =
        key === "causal"
          ? "Kemudahan menyebabkan kenaikan niat semua mahasiswa Indonesia."
          : "Pada sampel satu fakultas, kemudahan dan niat pakai berkorelasi positif.";
      return {
        kind: "completed",
        result: { kind: "draft", claims: [{ text, references: refs }] },
      };
    },
    () => assessment,
  );
}
