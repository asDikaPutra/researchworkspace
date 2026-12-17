import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { ExtractionContract } from "../src/extraction-contract.js";

const contract = new ExtractionContract();

test("Antrean ekstraksi hanya membawa ID pekerjaan dan versi", () => {
  const jobId = randomUUID();
  assert.deepEqual(JSON.parse(contract.serialize(jobId)), {
    schemaVersion: 1,
    jobId,
  });
  for (const bad of ["", "../file", "http://example.org", jobId + "\n"]) {
    assert.throws(() => contract.serialize(bad), /invalid_extraction_message/);
  }
});

test("Tolak tanda terima pekerjaan lain, status final dan data tambahan", () => {
  const jobId = randomUUID();
  const valid = { schemaVersion: 1, jobId, status: "validated" };
  contract.verifyReceipt(jobId, valid);
  for (const receipt of [
    null,
    {},
    { ...valid, jobId: randomUUID() },
    { ...valid, status: "succeeded" },
    { ...valid, schemaVersion: 2 },
    { ...valid, content: "private" },
    { ...valid, schemaVersion: "1" },
  ]) {
    assert.throws(
      () => contract.verifyReceipt(jobId, receipt),
      /invalid_worker_receipt/,
    );
  }
});
