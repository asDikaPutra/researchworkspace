import assert from "node:assert/strict";
import test from "node:test";
import { detectContext, contextOf } from "../app/proyek/draft-context.ts";

test("Bilingual headings preserve numbered questions and stop at references", () => {
  const result = detectContext(`PROPOSAL SKRIPSI
AKSES BUKU DIGITAL
DI SEKOLAH MENENGAH
Disusun oleh Rani
1.1 Rumusan Masalah
1. Bagaimana akses siswa?
2. Apa kendalanya?
1.2 Objectives
Measure access.
BAB III METODE PENELITIAN
Survei
References
An unrelated article`);
  assert.deepEqual(result.context, {
    title: "AKSES BUKU DIGITAL DI SEKOLAH MENENGAH",
    question: "1. Bagaimana akses siswa?\n2. Apa kendalanya?",
    objective: "Measure access.",
    method: "Survei",
  });
});
test("Abstract suggestions use verbatim text and explicit fields take priority", () => {
  const text =
    "Abstrak\nPenelitian ini bertujuan mengukur literasi. Penelitian ini menggunakan metode survei.\nKata kunci: sekolah, literasi";
  assert.deepEqual(detectContext(text).context, {
    topic: "sekolah, literasi",
    objective: "Penelitian ini bertujuan mengukur literasi.",
    method: "Penelitian ini menggunakan metode survei.",
  });
  assert.equal(detectContext(text + "\nTopik: Siswa").context.topic, "Siswa");
});
test("Unknown and excessive fields remain unset, context excludes unrelated content", () => {
  assert.deepEqual(detectContext("Tujuan: " + "x".repeat(2001)), {
    context: {},
    tooLong: ["objective"],
  });
  assert.deepEqual(detectContext("Belum ada fokus.").context, {});
  assert.deepEqual(
    contextOf({ title: "   ", topic: "  Minat baca ", drafts: ["private"] }),
    { topic: "Minat baca" },
  );
});

test("An inline objective cannot leak into the title", () => {
  const { context } = detectContext(
    "Judul: Literasi digital. Tujuan penelitian ini adalah mengukur minat baca. Metode: survei.",
  );
  assert.equal(context.title, "Literasi digital.");
  assert.equal(context.method, "survei.");
});
