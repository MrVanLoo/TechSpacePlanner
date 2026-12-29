# Tech space planner

A to-scale planner for labs, makerspaces and machine shops, built from LiDAR room scans (LagarScan exports). Drag benches, machines, storage and practice areas such as an FTC field into a room. Every item has a clearance zone, and the page flags overlaps, tight gaps and blocked doors as you work. Teams save rooms and named layouts to a shared database when the page runs as a claude.ai artifact.

**Plan / 3D** switches between the floor plan and a 3D view of the same layout. Items can be dragged in either view. In 3D, dragging anywhere else turns the room; on a touch screen, tap an item first, then drag it.

**Export DXF** downloads the current layout as a full-size CAD drawing in inches. Walls, doors, windows, furniture, machines, clearances and labels are on separate layers.

Made for A2 STEAM FTC teams 25905 and 32002.

**Use it:** https://mrvanloo.github.io/TechSpacePlanner/ (GitHub Pages; work is kept in your browser) or the team's claude.ai artifact (adds shared saving for the team).

```
npm install
npm run build   # dist/index.html (artifact) + _site/index.html (GitHub Pages)
npm test        # build + smoke test
```

Open `_site/index.html` in a browser to use it locally. Every push to `main` rebuilds and deploys GitHub Pages (`.github/workflows/pages.yml`). Team saving needs the claude.ai artifact; offline, work is kept in the browser. See [HANDOFF.md](HANDOFF.md) for the data model, rules, parser notes and open items.
