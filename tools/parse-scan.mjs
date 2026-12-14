// Usage: node tools/parse-scan.mjs <LagarScan.zip|scan.json> [out.json]
// Runs the same parser the page uses, so built-in rooms match rooms loaded in the browser.
import {readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
const require = createRequire(import.meta.url);
const parseScan = require("../src/parser.cjs");
const JSZip = require("jszip");
const [, , input, out] = process.argv;
if (!input) { console.error("Usage: node tools/parse-scan.mjs <scan.zip|scan.json> [out.json]"); process.exit(1); }
let scan, meta = null;
if (input.endsWith(".json")) scan = JSON.parse(readFileSync(input, "utf8"));
else {
  const z = await JSZip.loadAsync(readFileSync(input)), names = Object.keys(z.files);
  const sj = names.find(n => /(^|\/)scan\.json$/i.test(n)), mj = names.find(n => /(^|\/)meta\.json$/i.test(n));
  if (!sj) throw new Error("No scan.json in zip");
  scan = JSON.parse(await z.file(sj).async("string"));
  if (mj) meta = JSON.parse(await z.file(mj).async("string"));
}
const def = parseScan(scan, meta, input.replace(/^.*\//, "").replace(/\.(zip|json)$/i, ""));
const json = JSON.stringify(def);
if (out) { writeFileSync(out, json); console.log(`${def.name}: ${def.area} ft², ${def.items.length} items -> ${out}`); }
else console.log(json);
