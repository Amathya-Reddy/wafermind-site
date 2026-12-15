# Semiconductor Pie

The homepage owns the wheel, index and article routes. The previous Atlas entry point forwards the query and fragment to Home. Each screen has a bookmarkable URL, using the same static hash navigation as the Lab. No build step, new service or production dependency is required.

| Entry | Destination |
| --- | --- |
| `/` or `/#wheel` | Eight-domain wheel |
| `/#wheel/devices-memory` | Wheel with a pinned preview |
| `/#domain/devices-memory` | Domain introduction, subdomains, tools, workflow, learning and research |
| `/#topics` | Expandable, keyboard-accessible HTML index |
| `/#atlas-memory-storage` | Subdomain |
| `/#atlas-emerging-nvm` | Topic with individual concepts |
| `/#atlas-reram` and `/#atlas-rram` | Same concept, with links into all seven other domains |
| `/atlas-models.html` | Hardware gallery, original 3D controls, tree and list using the eight-domain hierarchy |
| `/tour.html` | Original 3D tour, lessons, checkpoints and achievement |

On desktop, hover previews a sector, click or Enter opens it, arrow keys move focus and Space pins a selection. On touch, tap once to select and tap again or choose Explore domain. The panel arrows and HTML topic index provide alternatives to selecting an SVG path. The slash key opens search. Reduced motion is respected.

## Motion on the wheel

The WebGL scene draws a rotating processor, flowing particle fields and a point cloud for the selected domain. On small phones the first selection replaces the processor with the domain model inside the ring. A module worker samples the existing 3D exhibits on demand. The canvas ignores pointer input so links and keyboard focus stay on the SVG.

Pause motion saves the preference on this device. Reduced motion starts with static artwork. Search, background tabs and navigation away from the wheel suspend rendering. Browsers without WebGL keep the illustrations with a simpler 2D particle field. The hardware gallery remains linked from domains and topics.

## Migration audit

The original tree in `assets/atlas-data.js` remains the source for the 231 existing IDs, descriptions and citations. Its root is available in the 3D tree. The 11 former branch IDs open the relevant domain and show the original overview, model and direct links to former children, including those moved to another domain. Each row counts the original branch itself and its descendants, including aliases.

| Original branch | Original IDs | Destination by domain number |
| --- | ---: | --- |
| Materials & Wafers | 15 | 15 in 01 |
| Devices & Physics | 19 | 18 in 02, bands and carriers in 01 |
| Fabrication | 31 | 28 in 03, starting wafer and its two children in 01 |
| Equipment & Metrology | 16 | 16 in 03 |
| Design | 25 | 22 in 04, physical design and two supplier records in 05 |
| EDA & IP | 20 | 19 in 05, RISC-V in 04 |
| Testing | 27 | 27 in 06 |
| Reliability & Qualification | 18 | 18 in 06 |
| Packaging & Chiplets | 19 | 16 in 07, TSMC in 03, ASE and Amkor in 06 |
| Applications & Memory | 21 | 6 in 08, 11 in 02, 4 in 04 |
| Industry & Supply Chain | 19 | 18 in 08, CG Semi in 06 |
| Semiconductors root | 1 | Wheel and tree root |

All 231 original IDs resolve. No original record was dropped. The source has 47 subdomains and 172 deeper nodes. Eight repeated company records are linked to their canonical profiles. The AMD, TSMC, ASE, Amkor, CG Semi, Cadence and Synopsys profiles keep each original role, source and a path back to that context. Eight additional subdomains and 63 new topics bring the catalog to 55 subdomains and 227 unique topics. Counts exclude the root, domains, original branch overviews and secondary references.

The tour keeps its eleven model identifiers, 22 lessons, completion flags, account namespaces and Silicon Pathfinder badge. Reading an article never awards completion. Old visit and study links reach the separate tour, and sign-in returns to the requested stop. Lab state and course code are unchanged.

## Extending the catalog

- Define domain metadata, workflow, tools and resource IDs in `assets/knowledge/domains.js`. Illustrations, typography, icons, books and exercises use existing Wafermind assets.
- Attach a new group or topic by ID in `concepts.js`. Use the parent ID as the key. A child row holds an ID, label, summary and optional reference ID. The catalog constructs parent links, counts and the search index from the tree.
- Keep moves, aliases and alternate search terms in `catalog.js`. Give every group meaningful cross-domain connections in `links.js`. More specific topic links take precedence. Add a worked example to `examples.js` and verified publications to `resources.js`. Literature and patent searches are explicitly labeled.
- Preserve existing IDs in place. Adding learning content does not require updating account or Firestore data.

## Verification

From the repository root, serve the site with `python3 -m http.server 8000 --bind 127.0.0.1`. With Playwright available, run `node tools/test-semiconductor-pie.mjs http://127.0.0.1:8000/`. Set CHROMIUM_PATH only when using a system Chromium executable.

Run `node --test tests/knowledge.test.mjs tests/pie-motion.test.mjs` for catalog and particle geometry checks. The complete suite uses `node --test --test-concurrency=1 tests/*.test.mjs tools/test-semtoura-voyage.mjs` with the local emulator and test packages described in SEMTOURA_SYNC.md. The browser checks cover pointer, touch, keyboard, history, search, links, responsive widths, hardware models, the Lab and console errors.
