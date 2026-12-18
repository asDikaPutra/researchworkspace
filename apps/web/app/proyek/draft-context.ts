import type { NewProject, Workspace } from "./api";

export type ResearchContext = NonNullable<NewProject["context"]>;
export type Key = keyof ResearchContext;
export const fields = {
  title: ["Judul penelitian", 500, "Judul sementara juga boleh"],
  topic: ["Topik", 500, "Fokus utama yang ingin diteliti"],
  question: [
    "Rumusan masalah",
    2000,
    "Tulis satu atau beberapa pertanyaan penelitian",
  ],
  objective: [
    "Tujuan penelitian",
    2000,
    "Apa yang ingin kamu ketahui atau capai?",
  ],
  reason: [
    "Latar belakang dan alasan",
    4000,
    "Masalah, kesenjangan riset, dan alasan memilih topik",
  ],
  scope: [
    "Ruang lingkup",
    2000,
    "Objek, lokasi, periode, atau batasan penelitian",
  ],
  method: [
    "Metode penelitian",
    4000,
    "Pendekatan, cara pengumpulan, dan analisis data",
  ],
  dataSource: [
    "Sumber data dan sampel",
    2000,
    "Partisipan, populasi, dokumen, atau dataset",
  ],
  contribution: [
    "Manfaat dan kontribusi",
    2000,
    "Siapa yang terbantu dan apa kontribusi penelitian ini?",
  ],
} as const satisfies Record<Key, readonly [string, number, string]>;
export const keys = Object.keys(fields) as Key[];

export function contextOf(
  source: Workspace | ResearchContext,
): ResearchContext {
  const result: ResearchContext = {};
  for (const k of keys) {
    const value = source[k]?.trim();
    if (value) result[k] = value;
  }
  return result;
}

// Only lift text present in the manuscript. Unrecognised or ambiguous sections
// remain in the editable draft, never generated from a model or inferred as facts.
const headings: [Key, RegExp][] = [
  [
    "title",
    /^(judul( penelitian| proposal| skripsi| tesis)?|research title|title)$/i,
  ],
  ["topic", /^(topik|tema|fokus)( penelitian| riset)?$|^(research )?topic$/i],
  [
    "question",
    /^(perumusan masalah|rumusan masalah( penelitian)?|pertanyaan( penelitian| riset)?|research questions?|problem statement|research problem)$/i,
  ],
  [
    "objective",
    /^(tujuan( umum| khusus| penelitian| riset)?|(research )?(objectives?|aims?)|purpose of (the )?study)$/i,
  ],
  [
    "reason",
    /^(latar belakang( masalah| penelitian)?|alasan( pemilihan topik)?|background( of the study)?|research gap)$/i,
  ],
  [
    "scope",
    /^(ruang lingkup|batasan|pembatasan)( masalah| penelitian)?$|^scope( of the study)?$/i,
  ],
  [
    "method",
    /^(metode|metodologi|pendekatan|desain|jenis)( penelitian)?$|^(research )?(design|methods?|methodology)$/i,
  ],
  [
    "dataSource",
    /^(sumber data|jenis dan sumber data|populasi( dan sampel)?|sampel|partisipan|subjek|objek)( penelitian)?$|^(data sources?|participants|sample|population and sample)$/i,
  ],
  [
    "contribution",
    /^(manfaat|kontribusi|signifikansi|kegunaan)( penelitian)?$|^(contributions?|significance of the study|benefits)$/i,
  ],
];
const boundary =
  /^(?:tujuan penelitian ini\b|bab\s+[ivx\d]+\b|chapter\s+|daftar |abstrak\b|abstract\b|kata kunci|keywords?|pendahuluan$|tinjauan pustaka|kajian |landasan |hipotesis|kerangka |definisi |sistematika |teknik |instrumen |hasil |pembahasan|kesimpulan|saran$|lampiran|references|introduction|literature review|results|discussion|conclusion|oleh\b|disusun |diajukan |nama\b|nim\b|program studi|fakultas|universitas|pembimbing|penulis\b|author\b|skripsi$|tesis$|proposal( penelitian)?$)/i;
export function detectContext(text: string) {
  const context: ResearchContext = {};
  const tooLong: Key[] = [];
  let current: Key | undefined;
  let lines: string[] = [];
  function finish() {
    if (!current || !lines.length || context[current]) return;
    const value = lines
      .join(current === "title" || current === "topic" ? " " : "\n")
      .trim();
    if (value.length > fields[current][1]) tooLong.push(current);
    else if (value) context[current] = value;
  }
  const rows = text
    .replace(
      /([.!?]) +(?=(?:Tujuan penelitian ini|Judul:|Topik:|Metode:|Rumusan masalah:|Sampel:|Manfaat:))/gi,
      "$1\n",
    )
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const raw of rows) {
    if (/^\d+$/.test(raw)) continue;
    const line = raw
      .replace(
        /^(?:#{1,6}\s*|(?:bab\s+[ivx\d]+|[A-Z][.)]|\d+(?:\.\d+)*[.)]?)\s+)/i,
        "",
      )
      .replace(/\*\*/g, "");
    const parts = /^([^:：]{1,72})[:：]\s*(.*)$/.exec(line);
    const label = (parts?.[1] ?? line).trim().replace(/\s+/g, " ");
    const k = headings.find(([, pattern]) => pattern.test(label))?.[0];
    if (
      k ||
      boundary.test(line) ||
      /^bab\s+/i.test(raw) ||
      /^\d+\.\d+\s+\p{Lu}/u.test(raw) ||
      /\.{3,}\s*\d+$/.test(raw)
    ) {
      finish();
      current = k;
      lines = parts?.[2] ? [parts[2]] : [];
    } else if (current) lines.push(raw);
  }
  finish();
  // A cover may omit "Judul". Only suggest a short cover line, not body prose.
  const coverStart = rows.findIndex(
    (line) =>
      !/^(proposal( penelitian| skripsi| tesis)?|skripsi|tesis)$/i.test(line),
  );
  let cover = rows[coverStart];
  if (cover && cover === cover.toUpperCase()) {
    for (const part of rows.slice(coverStart + 1, coverStart + 4)) {
      if (
        part !== part.toUpperCase() ||
        boundary.test(part) ||
        headings.some(([, re]) => re.test(part)) ||
        /^\d|[:：.!?]/.test(part)
      )
        break;
      cover += " " + part;
    }
  }
  if (
    !context.title &&
    cover &&
    cover.length >= 15 &&
    cover.length <= 260 &&
    !boundary.test(cover) &&
    !/[:：.!?]|^\d|^#/.test(cover) &&
    !headings.some(([, re]) => re.test(cover)) &&
    cover.split(/\s+/).length >= 4
  )
    context.title = cover;
  if (!context.topic && !tooLong.includes("topic")) {
    const keywords = /^(?:kata kunci|keywords?)\s*[:：]\s*([^\r\n]{2,500})$/im
      .exec(text)?.[1]
      ?.trim();
    if (keywords) context.topic = keywords;
  }
  // Common abstract sentences are useful when there are no explicit headings.
  for (const [key, pattern] of [
    [
      "objective",
      /(?:^|[.!?]\s+)((?:penelitian ini bertujuan|tujuan penelitian ini (?:adalah|yaitu)|this study aims) [^.!?]{5,450}[.!?])/im,
    ],
    [
      "method",
      /(?:^|[.!?]\s+)((?:penelitian ini menggunakan|metode yang digunakan (?:adalah|yaitu)|this study (?:uses|used)) (?:metode|pendekatan|desain|a |an )[^.!?]{5,450}[.!?])/im,
    ],
  ] as const) {
    if (!context[key] && !tooLong.includes(key)) {
      const sentence = pattern.exec(text)?.[1]?.replace(/\s+/g, " ");
      if (sentence) context[key] = sentence;
    }
  }
  return { context, tooLong };
}
