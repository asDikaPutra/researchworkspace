import { fixture } from "./demo.ts";
import { keys, tools } from "./workspace.ts";
import type { Settings, Workspace, Key, DecisionFact } from "./workspace.ts";
export function preset(): Settings {
  return {
    name: "Mentor metodologi",
    language: "id",
    tone: "socratic",
    instructions:
      "Bantu mahasiswa {{jenjang}} memeriksa bagian {{bagian}}. Fokus pada batas populasi dan dukungan sumber.",
    memory: ["method", "population"],
    tools: [...tools],
    includeText: true,
  };
}
export function exampleProject(arif: boolean) {
  const { request, state } = fixture();
  const project = arif ? "arif" : "rani";
  request.project = state.project = project;
  request.operation = "review";
  request.promptVersion = "review@1";
  request.sections = [arif ? "metode" : "pendahuluan"];
  request.sourceIds = ["A"];
  const source = state.sources[0];
  source.project = project;
  if (arif)
    source.quote =
      "Studi pembanding melibatkan perusahaan besar dengan pengalaman penggunaan sistem informasi selama satu tahun.";
  const fact = (
    key: Key,
    value: string,
    version = 1,
    status: DecisionFact["status"] = "confirmed",
  ): DecisionFact => ({
    tenant: state.tenant,
    project,
    key,
    value,
    version,
    status,
    origin: "Profil riset",
  });
  const facts = [
    fact("topic", arif ? "Adopsi sistem informasi" : "Perpustakaan digital"),
    fact("method", "Survei"),
    fact(
      "question",
      arif
        ? "Bagaimana pelaku usaha menggunakan sistem informasi?"
        : "Bagaimana hubungan kemudahan dan niat pakai?",
    ),
    fact("population", arif ? "Perusahaan besar" : "Mahasiswa satu fakultas"),
    fact("limits", arif ? "Satu wilayah" : "Satu fakultas"),
    fact("population", "Semua responden di Indonesia", 2, "rejected"),
  ];
  const w: Workspace = {
    state,
    job: "latihan-1",
    actor: project,
    grants: [...tools],
    facts,
    tasks: [],
    scope: {
      sectionId: request.sections[0],
      memory: [...keys],
      sources: ["A"],
      readText: true,
    },
    section: {
      tenant: state.tenant,
      project,
      id: request.sections[0],
      version: state.revision,
      body: arif
        ? "Sampel terdiri atas perusahaan besar yang menggunakan sistem informasi."
        : "Kemudahan penggunaan menyebabkan kenaikan niat pakai di seluruh Indonesia.",
    },
  };
  return { w, request };
}
