import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app.js";
import { ExtractionContract } from "../src/extraction-contract.js";

function docker(args: string[], input = "") {
  const result = spawnSync(
    "docker",
    [
      "compose",
      "-f",
      "../worker-python/compose.yaml",
      "run",
      "--pull=never",
      "--rm",
      "-T",
      ...args,
    ],
    { input, encoding: "utf8", timeout: 30000, maxBuffer: 65536 },
  );
  assert.ifError(result.error);
  return result;
}

test("NestJS → container Python → validasi tanda terima", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  await app.init();
  const contract = app.get(ExtractionContract);
  const jobId = randomUUID();
  const result = docker(["worker"], contract.serialize(jobId));
  assert.equal(result.status, 0, result.stderr);
  contract.verifyReceipt(jobId, JSON.parse(result.stdout));
});

test("Tolak data privat tanpa membocorkan isi pesan", () => {
  const input = JSON.stringify({
    jobId: randomUUID(),
    schemaVersion: 1,
    content: "private-sentinel",
  });
  const result = docker(["worker"], input);
  assert.equal(result.status, 2, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { error: "invalid_message" });
  assert.doesNotMatch(result.stdout + result.stderr, /private-sentinel/);
});

test("Worker memakai filesystem baca saja, loopback saja dan hak terbatas", () => {
  const result = docker([
    "--entrypoint",
    "/worker/.venv/bin/python",
    "worker",
    "-I",
    "-c",
    `
import os, pathlib, socket
assert os.getuid() == os.getgid() == 10001
assert os.statvfs("/worker").f_flag & os.ST_RDONLY
assert {name for _,name in socket.if_nameindex()} == {"lo"}
status = pathlib.Path("/proc/self/status").read_text().splitlines()
fields = dict(line.split(":",1) for line in status)
assert int(fields["CapEff"],16) == 0 and int(fields["NoNewPrivs"]) == 1
assert "RISETKU_DB_PASSWORD" not in os.environ and "POSTGRES_PASSWORD" not in os.environ
`,
  ]);
  assert.equal(result.status, 0, result.stderr);
});
