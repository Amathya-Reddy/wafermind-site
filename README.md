# WaferMind

WaferMind is a static semiconductor education site with an interactive Lab and a Verilog workbench. The five HTML pages load native JavaScript modules and CSS directly. Node, Java, Python and Icarus are development tools. The checked-in HTML works directly. A small generator keeps each page’s header synchronized.

## Start here

| Entry point | Responsibility | Code |
| --- | --- | --- |
| `index.html` | Semiconductor Pie, search, topic and tree routes | `assets/knowledge/`, `SEMICONDUCTOR_PIE.md` |
| `lab.html` | Six sectors, guided path, movie and circuit models | `assets/lab/` |
| `build.html` | Editor, stage controls, job history and artifact viewers | `assets/build/` |
| `founder.html`, `account.html` | Contact, authentication and the authorized inbox | `assets/`, `ACCOUNT.md`, `firestore.rules` |
| Shared shell | Static head, navigation, skip link, typography and keyboard focus | `tools/pages.mjs`, `assets/site.css` |
| Shared navigation | Account-aware Push Log | `assets/push-menu.js`, `assets/push-nav.css` |
| Quality checks | Offline fixtures, browser checks, Firestore rules, candidate ZIP | `tests/`, `tools/`, `.github/workflows/build-workbench.yml` |

Use the test commands for isolated development. A plain local web server still loads the site's configured Firebase and Azure clients. Opening a page on localhost does not turn those clients into mocks.

## Change shared pages

Edit `tools/pages.mjs` to change navigation, shared head tags, route-specific scripts or header controls. Run `npm run sync:pages` and commit the generated HTML with the template. Edit page bodies directly after the `<!-- Page content -->` marker. The generator verifies all markers before writing. The offline tests reject stale output. Pages can serve the checked-in files without a client-side header request.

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
| `npm test` | Syntax and all offline Node test files, including Build handlers, navigation, catalogs and Lab. No package install required. |
| `npm run test:rtl` | Compiles generated fixtures, runs Icarus, checks expected failures, VCD presence and frontend output handling. The temporary fixture directory is removed after the run. |
| `npm run test:rules` | Runs the two policy suites in a fresh emulator on `127.0.0.1:8081`. Leave the port free. The first run downloads the checksum-pinned emulator. Denial messages are expected in negative tests. |
| `npm run test:browser` | Serves the allowed files on loopback, substitutes signed-out Firebase modules and rejects unexpected requests. Exercises desktop and mobile Chromium, then verifies a temporary ZIP against the tested bytes. |

The rules tests use a demo project and synthetic users. The inbox test substitutes its test owner in memory. These checks exercise the repository policy, independently of the policy deployed in Firebase. The npm Firebase SDK is test-only. The runtime SDK continues to load from the site's configured source.

Set `CHROMIUM_PATH` to use a compatible local browser executable, or `FIREBASE_EMULATORS_PATH` to choose the emulator cache directory. Neither test requires service credentials. The browser command prints the archive path, ZIP SHA-256 and a separate digest of the file paths and content. The ZIP contains five entry documents, assets and required licenses. It excludes the repository, tests, deployment settings and generated documentation. The check validates `CNAME` separately.

The browser suite intercepts SDK and job requests for its isolated fixtures. It checks a failed contact submission and retry, the Push Log layout, direct tree entry, fast navigation away from a pending tree load, a manual Build run, transcript download, undo, reload and fullscreen Lab controls. A simulated response cannot verify a deployed service.

## Build behavior and recovery

- Only Run build and the stage play buttons submit jobs. Inspecting a stage, opening a project or returning to the page leaves Build idle. History explicitly reopens a run.
- `assets/build/drafts.js` owns the existing `wm-build-session-v1` and `wm-build-drafts-v1:<scope>` storage keys. The editor flushes pending text to the outgoing guest or verified UID before switching accounts. Responses from an earlier identity are discarded.
- If a write fails, the active page keeps edits by identity. Retry after storage becomes available. For unreadable records or a detected change in another tab, download your edits before reloading. The comparison is best effort. Concurrent browser tabs have no shared lock.
- **Download drafts** saves a plain JSON snapshot of the current scope. Keep it private. To recover a file, copy the decoded `text` from its project’s `files` list into a file with the original name and upload the source again. The JSON is a backup, with no automatic import. Individual source downloads remain available. A temporary guest session cannot recover its history after a full reload.

### Build modules

| Module under `assets/build/` | Responsibility |
| --- | --- |
| `build.js` | Bind controls and render the selected project, stage, run and history. Only explicit run controls call the submission handler. |
| `editor.js` and `views.js` | Reuse unchanged highlighted chunks, keep strings and comments intact, and leave selection and undo in the native textarea. Views also render waveform and layout previews. |
| `drafts.js` | Store guest and verified-user drafts separately and retain failed writes in memory. |
| `jobs.js` | Construct requests and reject stale responses after identity changes. |
| `events.js` and `run-controller.js` | Read streamed UTF-8 records, isolate cancellation and reconnects, and stop after four consecutive empty or failed connections. Reconnecting never resubmits the job. |
| `diagnostics.js` and `output.js` | Interpret stage evidence, source aliases, diagnostics and the simulator transcript. |

## Rendering and loading

- Home loads the interactive tree and its CSS only on a tree route. A late import cannot replace another route. If loading fails the topic index remains accessible.
- Founder starts the 3D viewer when its portrait is visible. The poster gets the first opportunity to paint, with a two-second decode timeout. The contact form starts independently.
- Lab uses `assets/lab/resolution.js` for previews, lessons and fullscreen playback. On larger canvases a mean draw time over 33.3 ms for eight frames can reduce each buffer dimension to 86%, then 75%. It targets a floor of 540,000 pixels on those canvases, recovers in steps after consistently fast frames, and uses the original resolution on pause. The CSS size, camera, controls, lesson timing and half-adder logic stay independent of the buffer.

## Service boundaries

`assets/firebase-client.js` loads the shared Firebase SDK version. Account and Push Log use the full Firestore client for authorized reads. Contact loads Firestore Lite on submission. The shared Push Log consults permissions before retrieving public workflow data. Build uses a verified Firebase ID token or its guest session identifier for the configured Azure API.

| Client operation | HTTP contract used by Build |
| --- | --- |
| List or submit | `GET /jobs` returns history and the admin flag. `POST /jobs` takes a project snapshot and target, then returns a job ID. |
| View or cancel | `GET /jobs/{id}/input` reads the run snapshot. `GET /jobs/{id}/events` streams status. `POST /jobs/{id}/cancel` requests cancellation. |
| Download | `GET /jobs/{id}/file?path=…` returns a file. `GET /jobs/{id}/bundle` returns a download link. |
| Administration | `GET /admin` supplies authorized report sections. Server-side authorization must be tested separately. |

The worker and infrastructure are maintained outside this checkout. Avoid submitting real designs during testing. Do not log credentials, private sources, messages or signed links.

## Make a change

1. Use a branch and the commit convention in `AGENTS.md`. Reproduce the behavior with a small fixture first.
2. For a new page, register its navigation and metadata in `tools/pages.mjs`. Create the HTML file with the page marker and a main element, then run `npm run sync:pages`. Update the expected routes in the release tests and the browser smoke list. Review new asset types and retain their licenses.
3. Keep UI code in its owning feature. Extract shared modules when multiple callers need the same behavior. Preserve keyboard access, deep links, mobile controls and cleanup on navigation.
4. For a new service, document its identity checks and request, response and error shapes. Test with local fixtures and a separate authorized staging environment before introducing a live dependency. Keep service secrets outside public files.
5. Run `npm run validate` and review the diff and checks for the exact revision. Retain the last verified release before changing production.

## Deployment and rollback

GitHub Pages publishes from `main`. The checks workflow has read-only repository permissions and creates a temporary review archive. Pages runs separately. A successful check does not authorize a release or enforce a merge restriction.

After release approval, review and merge the tested revision, verify the Pages run for the published commit and smoke-test all five routes. If behavior regresses, stop promotion, revert the reviewed change through a branch and run the checks again. After authorized redeployment, confirm Pages, routing, account isolation and manual simulation starts. Preserve drafts during recovery.

## Change log

### 2026-12-22 · Frontend continuation

- Shared the static page shell, keyboard rules and Firebase initialization. Kept page-specific navigation controls and the existing runtime SDK version.
- Separated the job client, event reader, run controller and editor rendering. Protected against stale cancellation and repeated empty event connections.
- Deferred the tree and 3D portrait code, reused highlighted markup and adapted the Lab buffer during slow playback.
- Expanded automated checks for keyboard access, administrator layout, form recovery, manual jobs, downloads, editor fidelity and the guided tour.

### 2026-12-22 · Branch review

- Added locked test dependencies, checks on pushes and pull requests, local RTL and rules tests, browser checks and a verified review archive.
- Preserved pending editor changes on sign-in and sign-out. Added storage error recovery, stale response checks and a local backup download.
- Kept the five public routes, existing storage format, live SDK configuration, job contract and publishing settings unchanged.
