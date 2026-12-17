import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const moduleSource = ["policy", "demo"]
  .map((name) => {
    const source = readFileSync(
      new URL("../ai/" + name + ".ts", import.meta.url),
      "utf8",
    );
    return stripTypeScriptTypes(
      source.replace(/^import .*;$/gm, "").replace(/^export /gm, ""),
    );
  })
  .join("\n")
  .replace(/[ \t]+$/gm, "")
  .replace(/\n{3,}/g, "\n\n");
const page = readFileSync(
  new URL("../ai/lab.template.html", import.meta.url),
  "utf8",
);
writeFileSync(
  new URL("../docs/ai/simulator.html", import.meta.url),
  page.replace("/* POLICY */", () => moduleSource),
);
