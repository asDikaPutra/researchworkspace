import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const read = (file) =>
  readFileSync(new URL("../" + file, import.meta.url), "utf8");
const modules = ["policy", "demo", "workspace", "studio-demo"]
  .map((name) => {
    const ts = read("ai/" + name + ".ts");
    return stripTypeScriptTypes(ts)
      .replace(/^import [^;]+;/gm, "")
      .replace(/^export /gm, "");
  })
  .join("\n")
  .replace(/[ \t]+$/gm, "")
  .replace(/\n{3,}/g, "\n\n");
const html = read("ai/studio.template.html").replace(
  "/* LIBRARY */",
  () => modules,
);
writeFileSync(new URL("../docs/ai/prompt-builder.html", import.meta.url), html);
