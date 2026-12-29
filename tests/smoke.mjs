// Smoke test: node tests/smoke.mjs  (run `npm run build` first)
// Loads dist/index.html in Chromium, checks both built-in rooms, the library, and loading a scan zip.
import {readFileSync, existsSync} from "node:fs";
import {createRequire} from "node:module";
const require = createRequire(import.meta.url);
const {chromium} = require("playwright");
const root = new URL("..", import.meta.url).pathname;
const html = readFileSync(root + "dist/index.html", "utf8");
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1000}});
const errors = []; page.on("pageerror", e => errors.push(e.message));
await page.route(/jszip/, r => r.fulfill({path: require.resolve("jszip/dist/jszip.min.js")}));
await page.route(/npm\/three@/, r => r.fulfill({path: root + "node_modules/three/" + r.request().url().split(/three@[^/]+\//)[1], contentType: "text/javascript", headers: {"access-control-allow-origin": "*"}}));
await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
await page.setContent(`<!doctype html><html><head><meta charset=utf8></head><body>${html}</body></html>`);
await page.waitForTimeout(500);
const issues = () => page.$eval("#fIssues", e => +e.textContent);
const fail = m => { console.error("FAIL:", m); process.exitCode = 1; };
await page.selectOption("#preset", "sugg"); await page.waitForTimeout(150);
if (await issues() !== 0) fail("Lab 'FTC field layout' preset should have 0 conflicts");
await page.selectOption("#add", "mill"); await page.waitForTimeout(150);
if (!(await page.$eval("#iName", e => e.value)).startsWith("Vertical mill")) fail("Adding a mill should select it");
await page.selectOption("#room", "shop"); await page.waitForTimeout(150);
if (!(await page.$eval("#facts", e => e.textContent)).includes("685")) fail("Shop should report 685 ft²");
const zip = root + "scans-private/Pioneer_Machine_Shop.zip";
if (existsSync(zip)) {
  await page.setInputFiles("#file", zip); await page.waitForTimeout(1500);
  if (!(await page.$eval("#loadMsg", e => e.textContent)).startsWith("Loaded")) fail("Loading a scan zip should succeed");
} else console.log("skip: no private scan zip to test loading");
for (const w of [1200, 400]) { await page.setViewportSize({width: w, height: 900}); await page.waitForTimeout(100);
  if (await page.evaluate(() => document.documentElement.scrollWidth) > w) fail(`Horizontal scroll at ${w}px`); }
if (errors.length) fail("Page errors: " + errors.join(" | "));
// Standalone GitHub Pages copy: a real document in standards mode, no claude.ai runtime.
errors.length = 0;
await page.setViewportSize({width: 1200, height: 900});
await page.goto("file://" + root + "_site/index.html"); await page.waitForTimeout(500);
if (await page.evaluate(() => document.compatMode) !== "CSS1Compat") fail("_site page should render in standards mode");
if (await page.title() !== "Tech space planner") fail("_site page title");
if (await page.evaluate(() => getComputedStyle(document.body).backgroundColor) !== "rgb(15, 20, 22)") fail("_site should default to dark");
await page.click("#themeBtn"); await page.waitForTimeout(100);
if (await page.evaluate(() => getComputedStyle(document.body).backgroundColor) !== "rgb(255, 255, 255)") fail("_site toggle should switch to light");
await page.reload(); await page.waitForTimeout(500);
if (await page.$eval("html", e => e.dataset.theme) !== "light") fail("_site should remember the light choice");
await page.click("#themeBtn"); await page.waitForTimeout(100);
if (await page.$eval("html", e => e.dataset.theme) !== "dark") fail("_site toggle should switch back to dark");
await page.setViewportSize({width: 400, height: 900}); await page.waitForTimeout(100);
if (await page.evaluate(() => document.documentElement.scrollWidth) > 400) fail("_site: horizontal scroll at 400px");
await page.setViewportSize({width: 1200, height: 900});
await page.selectOption("#preset", "sugg"); await page.waitForTimeout(150);
if (await issues() !== 0) fail("_site: lab preset should have 0 conflicts");
if (await page.$("#themeBtn") === null) fail("_site should have a theme button");
if (!(await page.$eval("#saveBtn", e => e.disabled))) fail("_site: team save should be off outside claude.ai");
// DXF export: downloads, has the right size, and is not mirrored (checked by where the door sits in the drawing).
const dxf = async () => { const [d] = await Promise.all([page.waitForEvent("download"), page.click("#dxf")]);
  const L = readFileSync(await d.path(), "utf8").split("\r\n"), E = []; let c;
  for (let i = 0; i + 1 < L.length; i += 2) { if (L[i] === "0") E.push(c = {t: L[i + 1]}); else if (c) c[L[i]] = L[i + 1]; }
  const out = E.filter(e => e.t === "LINE" && (e[8] === "WALLS" || e[8] === "WINDOWS")), xs = out.flatMap(e => [+e[10], +e[11]]), ys = out.flatMap(e => [+e[20], +e[21]]);
  return {name: d.suggestedFilename(), E, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), door: E.find(e => e.t === "LINE" && e[8] === "DOORS")}; };
let D = await dxf();
if (D.name !== "A2 STEAM Lab FTC field layout (inches).dxf") fail("DXF name: " + D.name);
if (Math.abs(D.w - 40.94 * 12) > 0.1 || Math.abs(D.h - 27.88 * 12) > 0.1) fail(`Lab DXF size ${D.w} x ${D.h} in`);
if (Math.abs(+D.door[20]) > 0.1) fail("Lab DXF is mirrored: its door should be on the bottom wall");
if (!D.E.some(e => e.t === "TEXT" && e[1] === "FTC field")) fail("DXF should label the FTC field");
const same = JSON.stringify(D.E); await page.click("#flip"); D = await dxf();
if (JSON.stringify(D.E) !== same) fail("Flip view should not change the DXF");
await page.click("#flip"); await page.selectOption("#room", "shop"); await page.waitForTimeout(150); D = await dxf();
await page.selectOption("#add", "lathe"); await page.fill("#iName", "Façade – 12″"); await page.press("#iName", "Tab");
if (!(await dxf()).E.some(e => e.t === "TEXT" && e[1] === 'Facade - 12"')) fail("DXF labels should use plain characters");
if (!D.E.some(e => e.t === "LINE" && e[8] === "DOORS" && [20, 21].every(k => Math.abs(+e[k] - 17.63 * 12) < 0.1))) fail("Shop DXF is mirrored: its tall door should be on the top wall");
// 3D view: opens, draws something, selecting in it works, edits carry back to the plan, and it fits a phone.
await page.click("#v3"); await page.waitForSelector("#stage canvas", {timeout: 10000}); await page.waitForTimeout(300);
if (await page.$eval("#plan", e => getComputedStyle(e).display) !== "none") fail("3D should replace the plan");
if (await page.$$eval(".tags span", e => e.filter(x => x.style.visibility === "visible").length) < 5) fail("3D should label items");
const tag = page.locator(".tags span", {hasText: "Table 4"}), tb = await tag.boundingBox();
await page.mouse.click(tb.x + tb.width / 2, tb.y + tb.height + 6); await page.waitForTimeout(150);
if (await page.$eval("#iName", e => e.value).catch(() => "") !== "Table 4") fail("Clicking an item in 3D should select it");
await page.fill("#iH", "3.25"); await page.press("#iH", "Tab");
await page.selectOption("#room", "lab"); await page.waitForTimeout(150); await page.selectOption("#room", "shop"); await page.waitForTimeout(150);
await page.setViewportSize({width: 400, height: 900}); await page.waitForTimeout(150);
if (await page.evaluate(() => document.documentElement.scrollWidth) > 400) fail("3D: horizontal scroll at 400px");
await page.setViewportSize({width: 1200, height: 900}); await page.click("#v2"); await page.waitForTimeout(100);
if (await page.$eval("#stage", e => !e.hidden)) fail("Plan should replace 3D");
if (await page.evaluate(() => JSON.parse(localStorage.getItem("room-planner-v2")).rooms.shop.items.find(i => i.name === "Table 4").h) !== 3.25) fail("A height typed in 3D should be kept");
if (errors.length) fail("_site page errors: " + errors.join(" | "));
await browser.close();
if (!process.exitCode) console.log("smoke test passed");
