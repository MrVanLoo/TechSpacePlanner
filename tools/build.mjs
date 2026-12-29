// Inlines src/parser.cjs, src/walls.cjs, src/dxf.cjs, src/view3d.js and data/pioneer-machine-shop.json into src/page.template.html.
//   dist/index.html  -> the claude.ai artifact (starts at <title>; the publish adds the doctype skeleton)
//   _site/index.html -> a standalone copy for GitHub Pages (or any static host), with its own doctype and head
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";
const root = new URL("..", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
let html = read("src/page.template.html");
const parts = {"/*PARSER*/": "src/parser.cjs", "/*WALLS*/": "src/walls.cjs", "/*DXF*/": "src/dxf.cjs", "/*VIEW3D*/": "src/view3d.js", "/*SHOP_JSON*/": "data/pioneer-machine-shop.json"};
for (const [marker, file] of Object.entries(parts)) {
  if (html.split(marker).length !== 2) throw new Error(`The template should have ${marker} exactly once`);
  html = html.replace(marker, () => read(file).trim());
}
mkdirSync(new URL("dist", root), {recursive: true});
writeFileSync(new URL("dist/index.html", root), html);
console.log(`dist/index.html written (${(html.length / 1024).toFixed(1)} KB)`);

const desc = "A to-scale planner for labs, makerspaces and machine shops, built from LiDAR room scans. "
  + "Drag benches, machines, storage and practice areas into a room; every item has a clearance zone, "
  + "and the page flags overlaps, tight gaps and blocked doors.";
const site = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="${desc}">
<script>
${read("src/site-theme.js").trim()}
</script>
</head>
<body>
${html}
</body>
</html>
`;
mkdirSync(new URL("_site", root), {recursive: true});
writeFileSync(new URL("_site/index.html", root), site);
console.log(`_site/index.html written (${(site.length / 1024).toFixed(1)} KB)`);
