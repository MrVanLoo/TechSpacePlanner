# CLAUDE.md

Single-page room planner. **The GitHub Pages site is the primary target**; the claude.ai artifact is a secondary copy, updated only when Bill asks. Read HANDOFF.md first.

- Edit `src/page.template.html`, `src/parser.cjs`, `src/walls.cjs` (wall runs, shared), `src/dxf.cjs` (DXF export), `src/view3d.js` (3D view) and `data/*.json`. Never hand-edit `dist/index.html`; run `npm run build`.
- Run `npm test` (build + Playwright smoke test) before committing.
- Regenerate a parsed room with `node tools/parse-scan.mjs <zip> data/<room>.json`. A new built-in room also needs a marker or entry in the template's `BUILTIN` map and a build step.
- The page must stay one file that works in the artifact sandbox. Scripts only from approved CDNs with exact versions (currently jszip 3.10.1 from cdnjs, and three 0.170.0 from jsdelivr, loaded when 3D is first opened; keep the `three` dev dependency at the same version). No alert/confirm. Works at 400 px and in dark mode. Shared data only through `window.claude.use("db")`, with a localStorage fallback.
- Keep the `db` shapes (`rooms`, `layouts`) and the `localStorage` key `room-planner-v2` backward compatible. Add to `norm()` when changing the state shape.
- Never commit `scans-private/` or any LagarScan export: they contain GPS coordinates.
- Room coordinates: scanned rooms store y pointing down; a room with `def.flip` (the lab) stores y pointing up. Anything leaving the 2D view (DXF, 3D) must account for this or the room comes out mirrored. `state.flip` only mirrors the view.
- GitHub Pages deploys `_site/index.html` (built, git-ignored) on every push to `main`. It has no `window.claude`, so it runs on the localStorage fallback. It defaults to dark and gets a light/dark toggle from `src/site-theme.js`, which only the Pages build includes.
- To publish the artifact: the Artifact tool, `dist/index.html`, `url: https://claude.ai/artifact/FKMBed1NK5bwAo1ziKEGfr` (read it first). Omit `capabilities`.
