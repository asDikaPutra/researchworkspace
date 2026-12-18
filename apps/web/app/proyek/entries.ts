import type { NewProject } from "./api";
import type { ArtName } from "./art";

export type Entry = NonNullable<NewProject["entry"]>;

export const entries = {
  idea: [
    "bulb",
    "Belum tahu topiknya",
    "Yuk, cari ide dari hal yang bikin kamu penasaran.",
    "eksplorasi",
  ],
  topic: [
    "compass",
    "Sudah punya topik",
    "Kita kerucutkan jadi pertanyaan riset.",
    "eksplorasi",
  ],
  source: [
    "books",
    "Punya sumber bacaan",
    "Kumpulkan bacaan andalanmu di Pustaka.",
    "pustaka",
  ],
  draft: [
    "paper",
    "Sudah punya draf",
    "Bawa tulisanmu dan lanjutkan di Naskah.",
    "naskah",
  ],
} as const satisfies Record<Entry, readonly [ArtName, string, string, string]>;
