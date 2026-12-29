# Handoff: Tech space planner

**From:** a Claude chat session, Dec 13–14, 2026 · **For:** Claude Code + GitHub · **Team:** A2 STEAM FTC teams 25905 and 32002

## What this is

A to-scale planner for technical spaces: labs, makerspaces, machine shops. It is one self-contained HTML page, published as a claude.ai artifact, that:

- builds a room from a **LagarScan** (Lagarsoft LiDAR Scanner, Apple RoomPlan-style) export: walls, doors, open doorways, windows and furniture boxes
- lets people drag, rotate (90° steps), resize, lock and add items from a library (benches, machines, storage, practice areas like the FTC field, safety stations)
- gives every item a **clearance zone** and flags overlaps, gaps smaller than a clearance, blocked door swings and doorways, and items that run past a wall
- saves **rooms** and **named layouts** to a shared team database (claude.ai artifact `db` capability)

It started as "where does a full FTC field fit in the STEAM Lab" and was generalized at the team's request. The FTC field is now just one library item.

**Live artifact:** https://claude.ai/artifact/FKMBed1NK5bwAo1ziKEGfr (version 9, shared with the organization)

## Repo layout

| Path | What it is |
|---|---|
| `src/page.template.html` | The page: markup, CSS and the main script. Has two markers that the build fills in. |
| `src/parser.cjs` | `parseScan(scan, meta, fallbackName)`: turns a LagarScan `scan.json` (+ `meta.json`) into a room definition. Used by the page *and* by the Node tool, so built-in rooms match browser-loaded rooms. |
| `src/walls.cjs` | `wallRuns(def)`: the outline cut into wall, door and window stretches, for the DXF and 3D. |
| `src/view3d.js` | `makeView3d(...)`: the 3D view (three.js), redrawn from the same state by `render()`. Handles its own pointer input and reports picks and drags through `act`. |
| `src/dxf.cjs` | `layoutToDxf(def, state, zones, opts)`: the current layout as an R12 DXF in inches. GitHub Pages only (the claude.ai frame blocks downloads). |
| `data/pioneer-machine-shop.json` | Room definition for the machine shop, produced by `parseScan`. |
| `tools/build.mjs` | Inlines `src/parser.cjs` at `/*PARSER*/` and the shop JSON at `/*SHOP_JSON*/` → `dist/index.html`. |
| `tools/parse-scan.mjs` | `node tools/parse-scan.mjs <scan.zip|scan.json> [out.json]` |
| `tests/smoke.mjs` | Playwright smoke test (both rooms, the library, loading a zip, no horizontal scroll at 1200/400 px, no page errors). |
| `dist/index.html` | The built page. Byte-identical to the published version 9. This is the file to publish. |
| `scans-private/` | The two original LagarScan zips. **Git-ignored**: the exports contain the building's GPS coordinates. Keep them out of any public repo. |

```
npm install            # jszip + playwright
npx playwright install chromium   # if no browser is present
npm run build          # -> dist/index.html
npm test               # build + smoke test
```

## Runtime constraints (claude.ai artifact sandbox)

These shaped the code; keep to them or the published page breaks:

- **One HTML file.** The publish wraps it in a doctype/head/body skeleton, so the file starts at `<title>`, not `<!doctype>`.
- **External scripts only from approved CDNs, pinned:** the page loads `jszip@3.10.1` from cdnjs. Fonts only from Google Fonts. No other network calls.
- **Keep the `<meta name="claude:search">` tag** right after `<title>`, and update it when the page's purpose changes.
- **Shared data** uses `await window.claude.use("db")`, which resolves `null` outside claude.ai or when signed out. The page must work without it (it falls back to `localStorage`).
- No `alert`/`confirm`; delete actions use a two-click "Confirm" button.
- Must work at 400 px wide with no sideways scroll, and in light and dark themes (CSS tokens via `light-dark()`).

## Data model

**Coordinates:** feet; x = room's long axis, y = across; origin at the room's bounding-box corner. Items are axis-aligned boxes `{x, y, w, d}`. Rotation swaps `w`/`d` around the center.

**Room definition** (built-in or loaded):
```js
{ name, poly:[[x,y],...], doors:[{p:[[x,y],[x,y]], w, kind:"door"|"opening"}],
  windows:[{p:[[x,y],[x,y]]}], items:[Item], ceil, area, scanned?,
  flip?, note?, sugg?:{label, remove:[ids], add:[Item], moves:{id:[x,y,w,d]}} }
```
**Item:** `{id, name, kind, x, y, w, d, lock:0|1, low:0|1, over:0|1, clr?}`
- `over` = wall-mounted or on a counter (bottom > 1 ft off the floor): drawn dashed, ignored by collision checks
- `h` = height in ft, `z` = height off the floor for `over` items. Both optional: older layouts fall back to the room's own item, then to typical heights (`HT`). Doors have `h`; windows have `h` and `z` (sill).
- `low` = low-confidence scan item, labeled "(check)"
- `clr` = this item's clearance in ft; absent means "use the room's default clearance"
- `kind` matches a library key (`lathe`, `mill`, `field`, …) or a scanner category (`table`, `storage`, `stairs`, …)

**Per-room working state** (`localStorage["room-planner-v2"]` → `{cur, rooms:{[roomId]:State}, local:{[id]:RoomDef}}`):
`State = {items:[Item], walkGap /*default clearance*/, showWalk, flip, preset, seq}`
`norm()` migrates older states that still had a separate `field` object and `drvGap`.

**Shared db collections** (artifact database; both were empty at handoff):
- `rooms/{autoId}` → `{name, def:RoomDef, addedAt}`. Page room id is `"db:"+docId`.
- `layouts/{autoId}` → `{name, roomId, roomName, state:State, savedAt}`. Filtered client-side by `roomId`; a missing `roomId` means `"lab"`.
- Default access rules: signed-in viewers read; Contributors and up write.

## Rules engine (`analyze()` in the template)

For floor items (not `over`):
1. Overlap of two items → conflict.
2. Gap between two items < max(their clearances) → conflict, unless **both** are locked (built-ins). Touching (gap ≤ 0.05 ft) is allowed, so joined tables make one bench.
3. An item inside a door swing zone (leaf-length deep, or half the width for doors wider than 4.5 ft) or a doorway zone (3 ft deep) → conflict.
4. Item not inside the room polygon (0.3 ft tolerance for scan skew) → conflict; `stairs` are exempt.
Walls don't count toward clearance (benches go against walls).
"Find a spot" = grid search (0.5 ft) for no overlap with max distance to everything; if impossible, it retries with only locked items as obstacles and says so.

## Parser notes (`src/parser.cjs`)

- Frame: rotates so the **longest wall** lies along x, normalizes to the bounding box, and swaps axes if the room comes out taller than wide.
- Transforms in `scan.json` are column-major 4×4; the floor polygon is in the floor's local frame (apply the floor transform).
- Drops `chair` objects. Marks `over` if bottom > 1 ft. Auto-locks stairs, sinks and appliances, wall-mounted items, and `storage` within 0.75 ft of the bounding box.
- Scanner room labels ("kitchen", "diningRoom") are meaningless here and ignored.
- `meta.createdAt` is seconds since 2001-01-01 (Apple reference date).

## The two built-in rooms

**A2 STEAM Lab** (`id: "lab"`) is **hand-tuned, not parsed**: its frame and item list predate the parser. Changes made by hand:
- Room is half of a former gym: 23′6″ × 40′11″ main area plus a 4′4″ stairwell alcove, 981.5 ft², ceiling 19′4″ (confirmed).
- The scan missed the alcove's two short walls; they're closed by hand.
- The loft is storage only and **deliberately left out** (team decision).
- One 6′ double door (confirmed, the only door); its swing is **assumed inward**.
- Windows: the team confirmed "several, on the door wall"; the four on the plan are **placeholders**.
- Two cabinets were trimmed a few inches where scan error made them overlap the door and the cabinet run; two wall cabinets are locked.
- `flip: 1` so the double doors show at the bottom-left (team request).
- Preset "FTC field layout": the sofa (to be removed) is taken out, the field sits at x 9.32, y 5.71, and the 7 tables move to the counter end. 0 conflicts at the default clearances.

**Pioneer Machine Shop** (`id: "shop"`) is parsed by `parseScan` and is about 17′8″ × 39′, 684.9 ft², ceiling 14′4″/≈12′.
- About 0.5° out of square (long walls 38′8″ vs 39′1″): not yet tape-checked.
- Has a 3′ door, a ≈3′6″ open doorway, and 3 windows with sills 4–5 ft up.
- A 2′7″ × 9′10″ "door" beside the windows is **unconfirmed** (it may be a misread window).
- Machines show up as `Storage n` / `Table n` because RoomPlan has no machine category.

## Open items for the team

1. **Shop machines:** which boxes are which machines? Rename them, give them machine kinds and clearances, and lock the heavy ones. Consider an "item kind" picker in the Selected panel so a scanned box can become a `lathe`.
2. Shop's tall "door": real door or window?
3. Lab window count and positions; which way the double door swings.
4. Tape-check the shop's long walls.
5. Library sizes and clearances are generic starting points, **not safety standards**. Replace them with the team's real equipment and the school's shop rules.

## Ideas not built yet

- Per-side clearances (for example operator side only for a lathe; driver sides for the field, which the earlier FTC version had).
- Item kind picker and custom library entries saved to `db`.
- Export a layout as PNG/PDF for printing.
- Thumbnail image for the artifact card (pages using `db` get no automatic screenshot).
- Split `page.template.html` into modules if it keeps growing (it's ~400 lines now).

## Republishing to the same artifact URL

From Claude Code (or any Claude session with the Artifact tool), publish **`dist/index.html`** with `url: https://claude.ai/artifact/FKMBed1NK5bwAo1ziKEGfr`. A session that hasn't touched this artifact must **read it first** (`action: "read"`). The publish is refused otherwise and hands back the live version to merge against. Omit `capabilities` to keep the stored `{db:{}}` declaration. Don't change the `db` collection shapes without a migration: teammates' saved rooms and layouts live there.

## History (for context)

1. LagarScan of the STEAM Lab reviewed: scan quality, ceiling, loft, alcove, doors and windows.
2. FTC field fit analysis: no fit with the furniture as scanned; fits centered toward the door end once the tables move.
3. Interactive planner: drag, conflicts, 90° rotation, walkway halos for every item, view flip, team-saved layouts.
4. Machine shop scan reviewed; planner made multi-room with an in-browser scan loader.
5. Generalized to technical spaces: item library, per-item clearances, tightest-gap metric; the FTC field is now one item.

Scan reviews for both rooms are also in the claude.ai Project "FTC Robotics - A2 STEAM" (`claude/STEAM Lab scan review.md`, `claude/Pioneer Machine Shop scan review.md`).
