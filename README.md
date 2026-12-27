# WaferMind

WaferMind is an Astro site with five static routes, React interfaces and TypeScript controllers. The visualizations, simulation engines and editor use browser modules compiled by Vite. Build calls the existing Azure API. Account and contact use Firebase.

## Start here

| Route | Responsibility | Source |
| --- | --- | --- |
| `/` | Semiconductor Pie, search, topics and interactive tree | `src/pages/index.astro`, `src/components/home/`, `src/features/knowledge/` |
| `/lab/` | Six sectors, guided path, movie and circuit models | `src/pages/lab.astro`, `src/components/lab/`, `src/features/lab/` |
| `/build/` | Editor, stage controls, job history and artifact viewers | `src/pages/build.astro`, `src/components/build/`, `src/features/build/` |
| `/founder/` | 3D portrait and contact form | `src/pages/founder.astro`, `src/components/founder/` |
| `/account/` | Authentication, verification and the authorized inbox | `src/pages/account.astro`, `src/components/account/`, `ACCOUNT.md`, `firestore.rules` |
| Shared shell | Routes, document metadata, navigation, skip links | `src/lib/routes.ts`, `src/layouts/Site.astro`, `src/components/Navigation.astro` |
| Shared navigation | Account-aware Push Log | `src/features/push-menu.js`, `assets/push-nav.css` |
| Quality checks | Offline fixtures, browser checks, Firestore rules, candidate ZIP | `tests/`, `tools/`, `.github/workflows/build-workbench.yml` |

After installing dependencies, run `npm run dev` to preview edits. The development site loads the configured Firebase and Azure clients. Use the test commands for isolated development.

## Change shared pages

Edit source files under `src/`. Astro applies the shared layout to every route. React components hydrate on the pages that use them. Astro also compiles the local JavaScript engines, dynamic imports and 3D worker. `tools/assets.mjs` stages fonts, images, CSS and fixed legacy redirects in `.public/` before each build. Restart development after changing those static assets.

The canonical URLs have trailing slashes. Existing bookmarks ending in `.html` forward to the clean route and preserve both query parameters and hash fragments when JavaScript is enabled. Direct links ending in `/index.html` normalize in place. Keep all site links root-relative so that a nested route resolves its assets correctly.

Run `npm run sync:pages` to build `dist/` and refresh the generated root HTML, route directories and hashed `bundles/` for GitHub Pages. Commit those generated files with the source changes. Never hand-edit the generated files. `_config.yml` excludes source, tests, tooling and configuration from the published site. CI builds from the lockfile and compares the release byte for byte with the checked-in copy.

Use `assets/site.css` for the shared fonts, background token, focus ring and skip link. Each feature keeps its own layout, colors and controls. The Account page keeps its indexing restriction. The server-backed role check remains in `push-menu.js`. Never put the Push Log control directly in the template.

## Run the checks

Use Node 24.24.0 with npm, Python 3.10 or newer, Icarus Verilog with `vvp`, Java 21 and curl. Run the following from the repository root on a development machine. The workflow uses Ubuntu 24.04. On Ubuntu, install the `iverilog` package and include `--with-deps` with the Playwright install command if browser system libraries are missing.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npx --no-install playwright install --only-shell chromium
npm run validate
```

The workflow and `validate` stop on a failed step. The test commands run independently as well.

| Command | What it checks |
| --- | --- |
| `npm run check` | Type-checks the TypeScript, React components and Astro pages. |
| `npm run check:pages` | Compares the last build with the Pages release in the repository root. |
| `npm test` | Builds the Astro output and tests syntax, Build handlers, navigation, catalogs, Lab and the release files. |
| `npm run test:rtl` | Compiles generated fixtures, runs Icarus, checks expected failures, VCD presence and frontend output handling. The temporary fixture directory is removed after the run. |
| `npm run test:rules` | Runs the two policy suites in a fresh emulator on `127.0.0.1:8081`. Leave the port free. The first run downloads the checksum-pinned emulator. Denial messages are expected in negative tests. |
| `npm run test:browser` | Serves the allowed files on loopback, substitutes signed-out Firebase modules and rejects unexpected requests. Exercises desktop and mobile Chromium, then verifies a temporary ZIP against the tested bytes. |

The rules tests use a demo project and synthetic users. The inbox test substitutes its test owner in memory. These checks exercise the repository policy, independently of the policy deployed in Firebase. The npm Firebase SDK is test-only. The runtime SDK continues to load from the site's configured source.

Set `CHROMIUM_PATH` to use a compatible local browser executable, or `FIREBASE_EMULATORS_PATH` to choose the emulator cache directory. Neither test requires service credentials. The browser command prints the archive path, ZIP SHA-256 and a separate digest of the file paths and content. The ZIP contains five entry documents, four bookmark redirects, compiled modules, static assets and required licenses. It excludes the repository, tests, deployment settings and generated documentation. The check validates `CNAME` separately.

The browser suite intercepts SDK and job requests for its isolated fixtures. It checks a failed contact submission and retry, the Push Log layout, direct tree entry, fast navigation away from a pending tree load, a manual Build run, transcript download, undo, reload and fullscreen Lab controls. A simulated response cannot verify a deployed service.

## Build behavior and recovery

- Only Run build and the stage play buttons submit jobs. Inspecting a stage, opening a project or returning to the page leaves Build idle. History explicitly reopens a run.
- `src/features/build/drafts.js` owns the existing `wm-build-session-v1` and `wm-build-drafts-v1:<scope>` storage keys. The editor flushes pending text to the outgoing guest or verified UID before switching accounts. Responses from an earlier identity are discarded.
- If a write fails, the active page keeps edits by identity. Retry after storage becomes available. For unreadable records or a detected change in another tab, download your edits before reloading. The comparison is best effort. Concurrent browser tabs have no shared lock.
- **Download drafts** saves a plain JSON snapshot of the current scope. Keep it private. To recover a file, copy the decoded `text` from its project’s `files` list into a file with the original name and upload the source again. The JSON is a backup, with no automatic import. Individual source downloads remain available. A temporary guest session cannot recover its history after a full reload.

### Build modules

| Module under `src/features/build/` | Responsibility |
| --- | --- |
| `build.js` | Bind controls and render the selected project, stage, run and history. Only explicit run controls call the submission handler. |
| `editor.js` and `views.js` | Reuse unchanged highlighted chunks, keep strings and comments intact, and leave selection and undo in the native textarea. Views manage the Surfer dialog and render physical layout previews. |
| `drafts.js` | Store guest and verified-user drafts separately and retain failed writes in memory. |
| `jobs.ts` | Construct requests and reject stale responses after identity changes. |
| `events.ts` and `run-controller.ts` | Read streamed UTF-8 records, isolate cancellation and reconnects, and stop after four consecutive empty or failed connections. Reconnecting never resubmits the job. |
| `diagnostics.js` and `output.js` | Interpret stage evidence, source aliases, diagnostics and the simulator transcript. |

## Rendering and loading

- Home loads the interactive tree and its CSS only on a tree route. A late import cannot replace another route. If loading fails the topic index remains accessible.
- Founder starts the 3D viewer when its portrait is visible. The poster gets the first opportunity to paint, with a two-second decode timeout. The contact form starts independently.
- Lab uses `src/features/lab/resolution.js` for previews, lessons and fullscreen playback. On larger canvases a mean draw time over 33.3 ms for eight frames can reduce each buffer dimension to 86%, then 75%. It targets a floor of 540,000 pixels on those canvases, recovers in steps after consistently fast frames, and uses the original resolution on pause. The CSS size, camera, controls, lesson timing and half-adder logic stay independent of the buffer.

### Waveform viewing

Open **Waveform** in Output or select a VCD in Visuals, Files or a stage inspection. Wafermind fetches the artifact through the existing job client. Surfer opens the full VCD through a temporary browser blob URL. Up to 24 signals are selected from the first 64 KiB of the header to start. Add others from the hierarchy. On narrow screens use Surfer’s View menu to show the hierarchy and toolbar. Closing the dialog releases the URL and the viewer instance. Download VCD remains available when WebAssembly or WebGL is unavailable.

The viewer runs in its own document with a local-only connection policy. The pinned [Surfer 0.7.0 source](https://gitlab.com/surfer-project/surfer/-/tree/55124fa8ea1bc29b57f26bc7118608884cbd77ab) is distributed under EUPL-1.2. The JS and WASM come from the upstream web build at https://app.surfer-project.org/ and live under `assets/vendor/surfer-55124fa8/`, alongside the license and source notice. Only the original module and its gzip-compressed binary are included. Wafermind supplies its own frame and loader in `src/features/build/surfer.js` and `assets/build/surfer-frame.js`. When upgrading, verify both SHA-384 values against upstream HTML, use `gzip -9n` on the WASM, and review the version-specific message types. Update the asset paths, release allowlist and integrity tests together.

The browser suite requires Icarus Verilog. It runs the worker’s simulation and archive functions locally, then opens the generated counter and wide-bus traces through the real Build interface with an isolated job transport. It checks signal selection, a nested signal, cursor timing, large files, exact downloads, mobile layout and recovery from a failed load.

## Service boundaries

`src/features/firebase-client.js` loads the shared Firebase SDK version. Account and Push Log use the full Firestore client for authorized reads. Contact loads Firestore Lite on submission. The shared Push Log consults permissions before retrieving public workflow data. Build uses a verified Firebase ID token or its guest session identifier for the configured Azure API.

| Client operation | HTTP contract used by Build |
| --- | --- |
| List or submit | `GET /jobs` returns history and the admin flag. `POST /jobs` takes a project snapshot and target, then returns a job ID. |
| View or cancel | `GET /jobs/{id}/input` reads the run snapshot. `GET /jobs/{id}/events` streams status. `POST /jobs/{id}/cancel` requests cancellation. |
| Download | `GET /jobs/{id}/file?path=…` returns a file. `GET /jobs/{id}/bundle` returns a download link. |
| Administration | `GET /admin` supplies authorized report sections. Server-side authorization must be tested separately. |

The IHP worker and service adapter are in `tools/azure`. The private API and infrastructure are maintained separately. Avoid submitting real designs during testing. Do not log credentials, private sources, messages or signed links.

### Standalone RTL simulations

For a target of `validate` or `simulate`, the API dispatches directly to a separate container running Icarus and Yosys from the pinned LibreLane build. This avoids creating a new Azure job for each simulation. Synthesis and later targets always use the complete LibreLane image. The same worker handles source checks, the isolated subprocess, cancellation, stage checkpoints and waveform packaging. Opening Build wakes the API and the internal service without submitting a design. Build coalesces editor wake requests for two minutes. There is no periodic keepalive.

To prepare a release, run `python3 -B /opt/wm/pack_rtl.py` in the exact image in `contract.IMAGE` with the Azure tools directory mounted at `/opt/wm`. Keep the generated `/tmp/rtl.tar.gz` private. Verify the printed SHA-256, upload the archive to `releases/rtl-<sha256>.tar.gz` in the corresponding private storage account, and set `RTL_TOOLS_SHA256` on the API revision. The worker receives a short-lived read link for that single object. The controller checks the digest before unpacking.

Deploy the API and `rtl_server.py` in separate containers of the same Azure Container App with the pinned `RTL_IMAGE`. They start together and scale together between zero and one replica. Only the API uses the app ingress on port 8080. Set `RTL_HOST=sidecar` on the API. The simulation replica totals 2 vCPUs and 4 GiB. Allocate 0.5 vCPU and 1 GiB to the API, leaving 1.5 vCPUs and 3 GiB for RTL. The displayed job capacity covers both containers. Physical builds still have their own 2 vCPUs and 4 GiB. Give the RTL container `LOCAL_RTL=1` for loopback port 8091, the storage account name in `ACCOUNT`, the same `RTL_TOOLS_SHA256` and the SHA-256 of the decoded worker ZIP in `KIT_SHA256`. It requires no storage key or shared volume. Use separate filesystems. Deploy the adapter and scheduler together.

For an independently scaled worker, omit `LOCAL_RTL`, use a dedicated internal Container App with HTTPS ingress targeting port 8080 and set `RTL_HOST` on the API to its internal hostname. This can incur two sequential cold starts. Removing `RTL_HOST` selects manual Azure jobs with the small runtime. Removing both settings returns new requests to the full image.

The private endpoint accepts a job ID, a time-limited read link to that job's request and a checksum. The request supplies a write-once claim, cancellation marker read link and scoped artifact links. The worker processes one request at a time. Only verified tool files and controller code are reused. Each request starts a fresh process and the worker clears the previous design and simulator files. Never share the worker container with another service. The API owns admission, owner checks, cancellation and verification of results. A lost response must not trigger a second submission.

Whenever the image changes, update the Nix paths in the packager and adapter together. Run `python3 -B -m unittest discover -s tests -p 'test_azure*.py'` with Icarus on PATH. In staging, verify a supplied bench, generated vectors, a failing assertion and the VCD before promotion. To measure a cold submission, confirm the active revision has zero replicas through the Azure control plane. Submit a fresh project ID without opening Build first. Record the elapsed time to validation, simulation, the completion event and verified downloads separately. Repeat with a fresh project while the worker is ready. Queue time, image downloads and testbench runtime can vary.

## Make a change

1. Use a branch and the commit convention in `AGENTS.md`. Reproduce the behavior with a small fixture first.
2. For a new page, register its navigation and metadata in `src/lib/routes.ts`. Create an Astro page in `src/pages/` using the shared layout. Add its styles to `Site.astro`, then run `npm run sync:pages`. Update the expected routes in the release tests and the browser smoke list. Review new asset types and retain their licenses.
3. Keep UI code in its owning feature. Extract shared modules when multiple callers need the same behavior. Preserve keyboard access, deep links, mobile controls and cleanup on navigation.
4. For a new service, document its identity checks and request, response and error shapes. Test with local fixtures and a separate authorized staging environment before introducing a live dependency. Keep service secrets outside public files.
5. Run `npm run sync:pages`, `npm run validate` and `npm run check:pages` and review the diff and checks for the exact revision. Retain the last verified release before changing production.

## Deployment and rollback

GitHub Pages publishes from `main`. The checks workflow has read-only repository permissions and creates a temporary review archive. Pages runs separately. A successful check does not authorize a release or enforce a merge restriction.

After release approval, review and merge the tested revision, verify the Pages run for the published commit and smoke-test all five routes. If behavior regresses, stop promotion, revert the reviewed change through a branch and run the checks again. After authorized redeployment, confirm Pages, routing, account isolation and manual simulation starts. Preserve drafts during recovery.

## Change log

### 2026-12-22 · Astro migration

- Moved all five pages to a shared Astro layout. React manages search, the Lab map, process flow, reading list, stage controls, account and contact forms.
- Added clean directory URLs, redirects for previous bookmarks and tests for direct links, queries and hash navigation.
- Preserved browser storage keys, the Firebase permission model and the existing Azure job contract.

### 2026-12-22 · Frontend continuation

- Shared the static page shell, keyboard rules and Firebase initialization. Kept page-specific navigation controls and the existing runtime SDK version.
- Separated the job client, event reader, run controller and editor rendering. Protected against stale cancellation and repeated empty event connections.
- Deferred the tree and 3D portrait code, reused highlighted markup and adapted the Lab buffer during slow playback.
- Expanded automated checks for keyboard access, administrator layout, form recovery, manual jobs, downloads, editor fidelity and the guided tour.

### 2026-12-22 · Branch review

- Added locked test dependencies, checks on pushes and pull requests, local RTL and rules tests, browser checks and a verified review archive.
- Preserved pending editor changes on sign-in and sign-out. Added storage error recovery, stale response checks and a local backup download.
- Kept the five public routes, existing storage format, live SDK configuration, job contract and publishing settings unchanged.

### Independent IHP core builds

Build runs ordinary Verilog modules on IHP SG13CMOS5L 130 nm. The layout contains standard cells and core routing terminals. Pad cells, package connections, ESD structures, metal density fill and foundry release qualification require separate engineering. The original serial example retains its authored name and ports.

Use **Run simulation** for a direct Icarus run. Select a stage to inspect it, then **Run Until This Stage** to use compatible saved results. The play button opens **Run This Stage** to rerun that step even if its checkpoint is valid. Both actions build missing inputs and stop at the selected boundary. **Run Complete Flow** ends at the original, downloadable GDSII. Entering Build never submits a job.

Project settings are local to the draft. IHP projects have no special source-file count or RTL byte quota. The HTTP request envelope follows the existing 96 MiB worker file guard and is limited by available browser and server memory. Large drafts may exceed local browser storage. Export them before leaving. Use the file controls to assign RTL and bench roles. Set the top and any integer overrides in RTL validation. Keep the clock field empty for a combinational design or automatic detection. For several direct one-bit clock inputs, name the primary clock and expand **Additional clocks** in synthesis. The default period is 100 ns. Use an assertion-based bench with the selected parameters. Report failures with `$fatal` or `$error`. For RTL waveforms use a local VCD basename. Gate replay suppresses waveform dumps.

The primary clock belongs to group `main`. For each extra clock enter the input name, period, group and whole data ports. Other data ports use the primary clock. Put related clocks with a common starting edge in the same group. Different groups are asynchronous. OpenSTA excludes paths between those groups, so review synchronizers and crossing protocols independently. The worker checks the clock list against the elaborated register clocks. ABC uses the shortest period. The final SDC includes the selected I/O delays. Use your bench to drive actual frequencies. Generated samples pulse the clocks in sequence.

For a worked example, see `two_clocks()` in `tests/run_asic.py`. The primary clock `fast_clk` uses 10 ns and `slow_clk` uses 40 ns with `slow_reset, slow` assigned to it. The `transfer` and `syncpath` fixtures exercise the same register crossing under different timing relationships. In the editor, **Limitations** above **Build guide** describes the current worker and verification boundaries.

| Stage | Inputs and checks |
| --- | --- |
| Validation and simulation | Yosys elaborates the exact ports. Icarus runs any supplied bench. Generated smoke tests use 64 deterministic samples where outputs can be observed. Bidirectional terminals float during generated tests. Unknown samples cannot count as a functional pass. |
| Synthesis | Select the installed library and ABC strategy. Inspect the mapped netlist, cell count and cell area before sizing. |
| Floorplanning | Choose automatic utilization and core height-to-width ratio or explicit die width and height in µm. A uniform margin separates core and die. Check the final snapped row coordinates in DEF. Assign pins automatically or enter one port or bit per row, such as `data left msb 15`. Coordinates increase from the bottom or left and snap to tracks. Supply nets are separate. |
| Power and placement | Configure rails, stripe layers, width, pitch, spacing and optional ring. The 2.1 µm stripe default fits the IHP Metal4 and TopMetal1 via arrays. Both nets must retain rails and both requested strap layers in the PDN and routed DEF. Check placement density, timing and routability optimization and cell legality. |
| Clock tree and routing | Tune clustering and uncertainty for sequential logic. Combinational designs skip CTS. Set the metal range, capacity reduction, router effort, antenna repairs and optional port diodes. |
| Extraction and timing | Extract SPEF and select typical or all three characterized corners. Review min and max paths, slack and violations with the requested final I/O delays. Review switching estimates, static voltage drop, clock periods and SDF files by corner. A completed analysis may still miss timing. |
| Verification | Build the merged stream required for Magic and KLayout DRC and extracted Netgen LVS. Inspect antenna and routed functional results individually. The gate replay uses functional cell models without SDF. For combinational logic without inouts, enable Yosys SAT to compare the elaborated RTL and routed gates for all binary inputs. A timeout or unsupported model leaves this proof unavailable. |
| Export | Choose a basename and whether to include LEF with GDSII, DEF, Verilog and SDC. KLayout reopens the original stream for paged layer inspection. The archive includes stage reports and actual database checkpoints. |

`tools/azure/contract.py` and `settings.json` define validated options, technology identity and stage keys. The API finds previous jobs by owner and project. The controller verifies the archive digest, file digests, stage keys and parent identities before restoring LibreLane state. Simulation is a side input to verification. Changing a bench does not require another mapping pass. A forced step invalidates downstream work for that execution. Viewer preferences never enter the request.

Run `npm run validate` and `npm run check:pages` locally. In the pinned LibreLane image with the verified PDK installed and `PDK_ROOT` set, run `python3 -B tests/run_asic.py /tmp/evidence counter sequence` or omit the fixture names for the design matrix. Use a fresh output directory. The direct runner is only for trusted repository fixtures. The manual IHP workflow provisions this environment. The isolated worker smoke workflow also tests the controller, privilege drop and archive.

The private service operator can use `python3 tools/azure/integrate.py /path/to/reviewed-service.zip` in a private directory. It creates deterministic service and worker archives and refuses an unknown scheduler shape. Keep both out of source control. Test the pair in an isolated staging environment with its own job and storage. `WM_STAGE_URL` selects the staging endpoint for `tools/azure/probe.py`, which submits a real counter and validates its download. Obtain explicit production approval before promoting either the service or the website.
