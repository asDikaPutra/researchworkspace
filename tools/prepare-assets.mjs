import { copyFileSync, mkdirSync, rmSync } from "node:fs";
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
// Serve the matching PDF.js worker from our own origin, never a CDN.
copyFileSync(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  dir + "/pdf.worker.min.mjs",
);
copyFileSync("node_modules/pdfjs-dist/LICENSE", dir + "/pdfjs-LICENSE.txt");
copyFileSync("node_modules/fflate/LICENSE", dir + "/fflate-LICENSE.txt");
