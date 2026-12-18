import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const dir = "apps/web/public/assets";
mkdirSync(dir, { recursive: true });
// Remove only the old generated copies on upgrades.
for (const name of ["workspace", "prompt-builder.html", "simulator.html"])
  rmSync("apps/web/public/lab/" + name, { recursive: true, force: true });
for (const name of [
  "landscape.svg",
  "pingo.svg",
  "nunito-sans.woff2",
  "plus-jakarta-sans.woff2",
  "nunito-sans-LICENSE.txt",
  "plus-jakarta-sans-LICENSE.txt",
  "lucide-LICENSE.txt",
])
  copyFileSync("prototype/assets/" + name, dir + "/" + name);
// Resolve from the web workspace whether npm hoists its dependencies or not.
const web = createRequire(new URL("../apps/web/package.json", import.meta.url));
const { dependencies } = web("./package.json");
function copyAsset(pkg, source, target) {
  try {
    const manifest = web.resolve(pkg + "/package.json");
    const expected = dependencies[pkg];
    if (web(manifest).version !== expected)
      throw new Error("Diperlukan " + pkg + "@" + expected);
    copyFileSync(join(dirname(manifest), source), join(dir, target));
  } catch (cause) {
    if (["EPERM", "EACCES", "EBUSY", "ENOSPC"].includes(cause.code))
      throw cause;
    throw new Error(
      "Aset " +
        pkg +
        "/" +
        source +
        " tidak tersedia atau versinya tidak sesuai. Hentikan server, jalankan npm ci dari folder utama researchworkspace, lalu ulangi npm run dev.",
      { cause },
    );
  }
}
copyAsset("pdfjs-dist", "build/pdf.worker.min.mjs", "pdf.worker.min.mjs");
copyAsset("pdfjs-dist", "LICENSE", "pdfjs-LICENSE.txt");
copyAsset("fflate", "LICENSE", "fflate-LICENSE.txt");
