import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { openRecovery } from "../app/proyek/onboarding-recovery.ts";

const material = () => randomBytes(32).toString("base64url");
const progress = {
  entry: "topic",
  choosing: false,
  degree: "S2",
  name: "Riset sintetis",
  field: "Pendidikan",
  language: "id",
  manual: { topic: "Minat baca" },
  reattach: false,
  requestId: crypto.randomUUID(),
};

function browser(t) {
  const items = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => items.set(key, value),
      removeItem: (key) => items.delete(key),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  return items;
}

test("Pemulihan terenkripsi kedaluwarsa tujuh hari setelah simpan terakhir", async (t) => {
  const items = browser(t);
  const key = material();
  let now = Date.now();
  const day = 86400000;
  t.mock.method(Date, "now", () => now);
  const tab = await openRecovery("a", key);
  assert.equal(await tab.save(progress), true);
  assert.doesNotMatch([...items.values()][0], /Riset sintetis|Minat baca/);
  now += day;
  await tab.save(progress);
  now += 7 * day - 1;
  assert.deepEqual((await openRecovery("a", key)).current, progress);
  now++;
  assert.equal((await openRecovery("a", key)).current, undefined);
  assert.equal(items.size, 0);
});

test("Akun lain, kunci berbeda dan data rusak tidak membuka jawaban", async (t) => {
  const items = browser(t);
  const key = material();
  const tab = await openRecovery("a", key);
  await tab.save(progress);
  assert.equal((await openRecovery("b", key)).current, undefined);
  assert.equal(items.size, 1);
  const storageKey = [...items.keys()][0];
  assert.equal((await openRecovery("a", material())).current, undefined);
  items.set(storageKey, "{");
  const reset = await openRecovery("a", key);
  assert.equal(reset.current, undefined);
  assert.equal(items.size, 0);
  assert.equal(await reset.save(progress), true);
});

test("Perubahan lama dan tab lain tak menimpa jawaban terbaru atau membatalkan mulai ulang", async (t) => {
  const items = browser(t);
  const key = material();
  const tab = await openRecovery("a", key);
  const other = await openRecovery("a", key);
  const old = tab.save(progress);
  const next = { ...progress, name: "Nama baru" };
  assert.equal(await tab.save(next), true);
  assert.equal(await old, false);
  assert.equal(await other.save(progress), false);
  other.clear();
  assert.deepEqual((await openRecovery("a", key)).current, next);
  const pending = tab.save(progress);
  tab.clear();
  assert.equal(await pending, false);
  assert.equal(tab.current, undefined);
  assert.equal(items.size, 0);
});

test("Browser penuh atau diblokir tidak menyimpan jawaban tanpa enkripsi", async (t) => {
  const items = browser(t);
  const key = material();
  const tab = await openRecovery("a", key);
  localStorage.setItem = () => {
    throw new Error("quota");
  };
  assert.equal(await tab.save(progress), false);
  localStorage.getItem = () => {
    throw new Error("blocked");
  };
  assert.equal(await openRecovery("a", key), undefined);
  assert.equal(items.size, 0);
});
