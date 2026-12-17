import { cpSync, mkdirSync } from "node:fs";
const dir = "apps/web/public/lab";
mkdirSync(dir, { recursive: true });
cpSync("prototype", dir + "/workspace", { recursive: true });
for (const file of ["prompt-builder.html", "simulator.html"]) {
  cpSync("docs/ai/" + file, dir + "/" + file);
}
