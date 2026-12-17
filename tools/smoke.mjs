import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const children = [];
function start(cwd, args) {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  children.push(child);
}
const base = "http://127.0.0.1:3000";
async function check(path, match, code = 200) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(6000),
  });
  assert.equal(response.status, code, path);
  assert.match(await response.text(), match);
  console.log("OK", code, path);
}
try {
  start("apps/api", [
    "--env-file-if-exists=../../.env.api",
    "--env-file-if-exists=../../.env.auth",
    "dist/main.js",
  ]);
  start("apps/web", [
    "../../node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3000",
  ]);
  for (let i = 0; i < 60; i++) {
    assert(
      children.every((c) => c.exitCode === null),
      "Proses berhenti. Periksa log dan port 3000/4100.",
    );
    const ok = await fetch("http://127.0.0.1:4100/health/live", {
      signal: AbortSignal.timeout(1500),
    })
      .then((r) => r.ok)
      .catch(() => false);
    if (
      ok &&
      (await fetch(base, { signal: AbortSignal.timeout(2000) })
        .then((r) => r.ok)
        .catch(() => false))
    )
      break;
    await delay(400);
  }
  await check("/health/live", /"status":"ok"/);
  await check("/health/ready", /"status":"ready"/);
  await check("/api/v1/auth/config", /"csrfToken"/);
  await check("/api/v1/session", /unauthenticated/, 401);
  await check("/api/v1/billing/entitlements", /unauthenticated/, 401);
  await check("/api/v1/projects", /unauthenticated/, 401);
  await check("/masuk", /Selamat datang/);
  await check("/proyek", /Proyek saya/);
  await check("/proyek/baru", /Buat proyek penelitian/);
  await check("/", /Buka ruang latihan/);
  await check("/lab/workspace/index.html", /Ruang kerja penelitian/);
  await check("/lab/workspace/app.js", /Skripsi Rani/);
  await check("/lab/prompt-builder.html", /Prompt Builder/);
  await check("/lab/simulator.html", /Simulasi kebijakan AI/);
  await check("/internal/v1/jobs", /./, 404);
  assert(children.every((c) => c.exitCode === null));
} finally {
  await Promise.all(
    children.map(async (child) => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const stopped = once(child, "exit");
      child.kill("SIGTERM");
      const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
      await stopped;
      clearTimeout(timer);
    }),
  );
}
