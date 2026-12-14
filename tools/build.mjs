// Inlines src/parser.cjs and data/pioneer-machine-shop.json into src/page.template.html -> dist/index.html
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";
const root = new URL("..", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let html = read("src/page.template.html");
for (const marker of ["/*PARSER*/", "/*SHOP_JSON*/"]) if (!html.includes(marker)) throw new Error(`Missing ${marker} in template`);
html = html.replace("/*PARSER*/", () => read("src/parser.cjs"))
           .replace("/*SHOP_JSON*/", () => read("data/pioneer-machine-shop.json").trim());
mkdirSync(new URL("dist", root), {recursive: true});
writeFileSync(new URL("dist/index.html", root), html);
console.log(`dist/index.html written (${(html.length / 1024).toFixed(1)} KB)`);
