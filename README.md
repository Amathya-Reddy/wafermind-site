# WaferMind

WaferMind is a static semiconductor education site with an interactive Lab and a Verilog workbench. The five HTML pages load native JavaScript modules and CSS directly. Node, Java, Python and Icarus are development tools. The website has no compilation step.

## Start here

| Entry point | Responsibility | Code |
| --- | --- | --- |
| `index.html` | Semiconductor Pie, search, topic and tree routes | `assets/knowledge/`, `SEMICONDUCTOR_PIE.md` |
| `lab.html` | Six sectors, guided path, movie and circuit models | `assets/lab/` |
| `build.html` | Editor, stage controls, job history and artifact viewers | `assets/build/` |
| `founder.html`, `account.html` | Contact, authentication and the authorized inbox | `assets/`, `ACCOUNT.md`, `firestore.rules` |
| Shared navigation | Account-aware Push Log | `assets/push-menu.js`, `assets/push-nav.css` |
| Quality checks | Offline fixtures, browser checks, Firestore rules, candidate ZIP | `tests/`, `tools/`, `.github/workflows/build-workbench.yml` |

Use the test commands for isolated development. A plain local web server still loads the site's configured Firebase and Azure clients. Opening a page on localhost does not turn those clients into mocks.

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

## Build behavior and recovery

- Only Run build and the stage play buttons submit jobs. Inspecting a stage, opening a project or returning to the page leaves Build idle. History explicitly reopens a run.
- `assets/build/drafts.js` owns the existing `wm-build-session-v1` and `wm-build-drafts-v1:<scope>` storage keys. The editor flushes pending text to the outgoing guest or verified UID before switching accounts. Responses from an earlier identity are discarded.
- If a write fails, the active page keeps edits by identity. Retry after storage becomes available. For unreadable records or a detected change in another tab, download your edits before reloading. The comparison is best effort. Concurrent browser tabs have no shared lock.
- **Download drafts** saves a plain JSON snapshot of the current scope. Keep it private. To recover a file, copy the decoded `text` from its project’s `files` list into a file with the original name and upload the source again. The JSON is a backup, with no automatic import. Individual source downloads remain available. A temporary guest session cannot recover its history after a full reload.

## Service boundaries

The browser uses Firebase Auth and Firestore for account features. The shared Push Log consults permissions before retrieving public workflow data. Build uses a verified Firebase ID token or its guest session identifier for the configured Azure API.

| Client operation | HTTP contract used by Build |
| --- | --- |
| List or submit | `GET /jobs` returns history and the admin flag. `POST /jobs` takes a project snapshot and target, then returns a job ID. |
| View or cancel | `GET /jobs/{id}/input` reads the run snapshot. `GET /jobs/{id}/events` streams status. `POST /jobs/{id}/cancel` requests cancellation. |
| Download | `GET /jobs/{id}/file?path=…` returns a file. `GET /jobs/{id}/bundle` returns a download link. |
| Administration | `GET /admin` supplies authorized report sections. Server-side authorization must be tested separately. |

The worker and infrastructure are maintained outside this checkout. Avoid submitting real designs during testing. Do not log credentials, private sources, messages or signed links.

## Make a change

1. Use a branch and the commit convention in `AGENTS.md`. Reproduce the behavior with a small fixture first.
2. For a new public page, add its HTML entry to `pages` in `tools/site-candidate.mjs`, navigation, route checks and the browser smoke list. Review new asset types and retain their licenses.
3. Keep UI code in its owning feature. Extract shared modules when multiple callers need the same behavior. Preserve keyboard access, deep links, mobile controls and cleanup on navigation.
4. For a new service, document its identity checks and request, response and error shapes. Test with local fixtures and a separate authorized staging environment before introducing a live dependency. Keep service secrets outside public files.
5. Run `npm run validate` and review the diff and checks for the exact revision. Retain the last verified release before changing production.

## Deployment and rollback

GitHub Pages publishes from `main`. The checks workflow has read-only repository permissions and creates a temporary review archive. Pages runs separately. A successful check does not authorize a release or enforce a merge restriction.

After release approval, review and merge the tested revision, verify the Pages run for the published commit and smoke-test all five routes. If behavior regresses, stop promotion, revert the reviewed change through a branch and run the checks again. After authorized redeployment, confirm Pages, routing, account isolation and manual simulation starts. Preserve drafts during recovery.

## Change log

### 2026-12-22 · Branch review

- Added locked test dependencies, checks on pushes and pull requests, local RTL and rules tests, browser checks and a verified review archive.
- Preserved pending editor changes on sign-in and sign-out. Added storage error recovery, stale response checks and a local backup download.
- Kept the five public routes, existing storage format, live SDK configuration, job contract and publishing settings unchanged.
