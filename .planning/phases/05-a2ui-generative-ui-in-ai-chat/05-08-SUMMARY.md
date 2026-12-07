---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 08
subsystem: api
tags: [a2ui, generative-ui, mcp, chat, dashboard, node-test]

requires:
  - phase: 05-01
    provides: SURFACE_BUILDERS registry, buildToolSurface/projectToolResult/renderFromProjection, writeSurface, surfaceProjectionCache, summarizeSurface
  - phase: 05-04
    provides: confirm card with its own confirm- surfaceId prefix
  - phase: 05-06
    provides: write-gate userAction path (branch base for this plan)
provides:
  - portfolio_dashboard surface builder (Card -> Column [Chart?, Table, Text?]) built from formatDashboardResponse lines
  - resolveSurfaceBuilder (registry entry, else isPortfolioDashboardTool predicate)
  - per-builder surfaceId prefix field (contracts, dashboard)
  - isPortfolioDashboardTool exported from toolResultEnvelopes.js
  - four dashboard body fixtures (from FE Playwright mocks)
affects: [05-a2ui-generative-ui-in-ai-chat, chat-log surfaces, FE A2UI renderer (Chart/Table catalog)]

actuals:
  tokens: 7012
  tasks: 3
  commits: 4
plan_head_before: 327d7920de504fef7faf3c5df4eb6a33b2101ee6
plan_head_after: 1fefb311c55247c7ceb1d7e0ac5f39f256a20aed

tech-stack:
  added: []
  patterns:
    - "Predicate-based builder lookup: exact SURFACE_BUILDERS entry wins, then tool-family predicates"
    - "Dashboard surface rows are parsed from the exact text the model receives, so table and narrative cannot disagree"
    - "Chart shown only when every point is also a table row (render-time cross-check)"

key-files:
  created:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-dashboard.test.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-dashboard-stream.test.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/fixtures/a2ui/dashboard/getPortfolioDashboardCardsTotal.body.json
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/fixtures/a2ui/dashboard/getPortfolioDashboardInvoiceStatus.body.json
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/fixtures/a2ui/dashboard/getPortfolioDashboardCommittedVsActual.body.json
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/fixtures/a2ui/dashboard/getPortfolioDashboardRiskDistribution.body.json
  modified:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/a2uiSurfaces.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/toolResultEnvelopes.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/chatService.js

key-decisions:
  - "Dashboard fixtures are copied from the FE Playwright mocks (user decision use-mocks), not captured from a live API"
  - "Chart is rendered only if every series point matches a table row by metric and en-US rendered value; otherwise the surface is table-only (guards noise-filtered keys, percentage keys and keys containing ': ')"
  - "SURFACE_ID_PREFIX keeps a portfolio_dashboard -> dashboard entry so summarizeSurface maps the prefix back to the kind; builders also carry their own prefix field"
  - "dashboardTitle falls back to 'Dashboard' for names outside the three scopes (never reached through resolveSurfaceBuilder)"

patterns-established:
  - "Add a tool-family builder by extending resolveSurfaceBuilder with a predicate; builders receive ctx = { formatted, toolName }"

requirements-completed: [GENUI-02, GENUI-05]

coverage:
  - id: D1
    description: "Four dashboard body fixtures copied exactly from src/pages/__tests__/dashboard-contract-manager.spec.ts"
    requirement: GENUI-02
    verification:
      - kind: other
        ref: "Task 1 <automated> fixture checks (shape + transcribed values) and deepStrictEqual of cards/total against the mock literal"
        status: pass
    human_judgment: false
  - id: D2
    description: "Portfolio dashboard builder: rows mirror formatDashboardResponse lines, chart only for flat count breakdowns, ObjectIds dropped, row cap and byte-limit halving"
    requirement: GENUI-02
    verification:
      - kind: unit
        ref: "test/a2ui-dashboard.test.js#every table value is a formatted line and every chart point is a table row"
        status: pass
      - kind: unit
        ref: "test/a2ui-dashboard.test.js#deterministic invoice-status surface matches the expected messages"
        status: pass
      - kind: unit
        ref: "test/a2ui-surfaces.test.js (05-01 contract-list golden) and test/a2ui-confirm-card.test.js (05-04 golden)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Dashboard surfaces stream after tool_result, replay on cache hit with a fresh surfaceId, and are summarized as portfolio_dashboard in the chat log"
    requirement: GENUI-05
    verification:
      - kind: integration
        ref: "test/a2ui-dashboard-stream.test.js#dashboard frame follows tool_result"
        status: pass
      - kind: integration
        ref: "test/a2ui-dashboard-stream.test.js#cache hit replays the dashboard with a fresh surfaceId"
        status: pass
      - kind: integration
        ref: "test/a2ui-dashboard-stream.test.js#contract-level dashboards get no surface"
        status: pass
    human_judgment: false
  - id: D4
    description: "Dashboard card renders correctly against a live dashboard API (real payloads may differ from the mocks)"
    requirement: GENUI-02
    verification: []
    human_judgment: true
    rationale: "Fixtures came from FE mocks, not captured responses (A-02 use-mocks); end-of-phase UAT must check a live dashboard"

duration: 5min
completed: 2026-12-07
status: complete
---

# Phase 05 Plan 08: Portfolio Dashboard Surface Summary

**Portfolio dashboard A2UI builder: a metric/value Table parsed line-for-line from the formatDashboardResponse text the model sees, plus a bar Chart only for flat non-negative integer breakdowns, selected by the isPortfolioDashboardTool predicate and streamed, cached and logged like the contract list.**

## Performance

- **Duration:** about 5 min
- **Started:** 2026-12-07T12:13:28Z
- **Completed:** 2026-12-07T12:18:18Z
- **Tasks:** 3
- **Files modified:** 9 (3 source, 2 tests, 4 fixtures), all in the backend worktree `swifter-backend-mcp-a2ui` on `feat/a2ui-surfaces`

## Accomplishments
- Second GENUI-02 builder: `portfolio_dashboard` (prefix `dashboard`). Rows are the `- <path>: <value>` lines of the model-facing text, with the "(same value as ...)" hint removed. Rows whose path ends in `_id` or that contain a 24-hex run are dropped.
- `resolveSurfaceBuilder` checks for an exact registry entry first, then the `isPortfolioDashboardTool` predicate. `hasSurfaceBuilder`, `projectToolResult` and `renderFromProjection` all go through it, and every surfaceId now comes from `builder.prefix`.
- `isPortfolioDashboardTool` moved word for word into `toolResultEnvelopes.js`. The formatter and the builder now share it, and `formatToolResult` output is unchanged.
- The chat stream, cache-hit replay and chatlog `surfaces` summary handle dashboards through the existing 05-01 helpers. `chatService.js` needed no call-site changes.

## Task Commits

All in `C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui` (branch `feat/a2ui-surfaces`):

1. **Task 1: Dashboard fixtures from FE mocks** - `4cd93781` (test)
2. **Task 2: Dashboard builder, predicate lookup, per-builder prefix**
   - RED: `36c9bba1` (test)
   - GREEN: `e9244450` (feat)
3. **Task 3: Live stream, cache replay, chat-log summary** - `1fefb311` (test)

## Files Created/Modified
- `src/integration/a2uiSurfaces.js` - dashboard builder, `parseDashboardLines`, `dashboardTitle`, `dashboardChartSeries`, `resolveSurfaceBuilder`, `prefix` per builder, `dashboard -> portfolio_dashboard` summary kind
- `src/integration/toolResultEnvelopes.js` - exported `isPortfolioDashboardTool`
- `src/integration/chatService.js` - local predicate removed, now imported
- `test/a2ui-dashboard.test.js` - 17 builder tests (golden, lookup, fixtures, chart rule, empty, adjacency, ObjectId, limits, title, summary)
- `test/a2ui-dashboard-stream.test.js` - 6 executeTools stream tests
- `test/fixtures/a2ui/dashboard/*.body.json` - 4 dashboard bodies

## Fixture Source

**Fixtures from FE mocks, not captured.** The four bodies were copied exactly from the `route.fulfill` bodies in `src/pages/__tests__/dashboard-contract-manager.spec.ts` (cards/total, invoice-status, committed-vs-actual, risk-distribution). This follows the user decision "use-mocks" (A-02). cards/total was checked against the mock object literal with `deepStrictEqual`. The mock spec is unchanged (`git diff --quiet` exit 0), and a grep of the fixture folder found no bearer, authorization or JWT patterns.

## TDD Gate Compliance

- **Task 2 RED (`36c9bba1`):** `node --test test/a2ui-dashboard.test.js` ran 17 tests: 16 failed and 1 passed. The test file loaded cleanly because it uses a namespace import, so there was no link or syntax failure. Every target test failed on its planned assertion: no surface was built (`'surface built'`), or a missing export failed its `typeof === "function"` assertion. The one pass is the empty-input test, which expects `null` and gets it before any builder exists. This RED is valid.
- **Task 2 GREEN (`e9244450`):** 41/41 pass across the dashboard, contract-list golden and confirm-card golden tests.
- **Task 3:** The plan expected the 05-01 helpers to already carry dashboards once Task 2 routed them through `resolveSurfaceBuilder`, and they did. The new stream tests passed on first run against HEAD, so Task 3 is a single `test(...)` commit with no `feat(...)` commit. To show the tests do test something, I ran them in a temporary detached worktree at `36c9bba1` (before the builder). 4 of 6 failed: frame after tool_result, cache replay, approver title and sink summary. The 2 negative cases passed, as they should. I removed that temporary worktree afterwards.
- `workflow.tdd_mode` is off in config, so the `tdd-red-evidence` classifier was not run. The checks above are manual.

## Decisions Made
- The chart is cross-checked against the rows at render time. A point is drawn only when a row has the same metric and `value.toLocaleString("en-US")` matches. This enforces the GENUI-02 prohibition ("no number in the surface that is not in the model's text") even in these cases:
  - keys that `isDashboardNoise` drops from the text (for example `change: 0`)
  - keys ending in `percentage`, which the text shows as `5%`
  - keys containing `": "`
  - rows lost to the halving loop
- I kept `SURFACE_ID_PREFIX` for the confirm card and added `portfolio_dashboard: "dashboard"` to it, so `summarizeSurface` can map a prefix back to its kind. Builders also carry `prefix` (the plan requires it, and `renderFromProjection` uses it).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Chart/row consistency guard**
- **Found during:** Task 2
- **Issue:** `dashboardChartSeries` reads the raw payload, but the rows come from the formatted text. With noise-filtered keys, percentage-suffixed keys, `": "` in keys, or a payload that has to be halved, the chart could show a value that has no matching row. That would break the GENUI-02 integrity prohibition.
- **Fix:** `chartMatchesRows(series, rows)` in `render`. If any point has no matching row, the chart is left out.
- **Files modified:** src/integration/a2uiSurfaces.js
- **Verification:** "every table value is a formatted line and every chart point is a table row" passes for all four fixtures.
- **Committed in:** e9244450

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** Makes the integrity truth hold for every input. No scope creep.

## Issues Encountered
- `npm test` exits non-zero because of the known Node 22 multipart failure (`postFileUpload is sent as multipart/form-data...`, test/contract-attachments.test.js). This failure existed before this plan. Full suite: **561 pass / 1 fail** (baseline 538/1, plus 23 new tests). The `&&` in the npm script stops the import smoke check from running after that failure, so I ran it on its own: exit 0.

## Verification
- Task 1: both `<automated>` checks pass, and the mock spec is unchanged.
- Task 2: `node --test test/a2ui-dashboard.test.js test/a2ui-surfaces.test.js test/a2ui-confirm-card.test.js` gives 41 pass / 0 fail. All acceptance greps pass:
  - the predicate is no longer defined in `chatService.js` (0)
  - it is exported from `toolResultEnvelopes.js` (1)
  - `resolveSurfaceBuilder` is exported (1)
  - `prefix: "dashboard"` is present (1)
  - the integrity test exists (1)
- Task 3: `node --test test/a2ui-dashboard-stream.test.js` gives 6/6 pass, and the `swifter-backend` main checkout is still on `dev`.
- The contract-list and confirm-card goldens are unchanged. The stream test checks that `formatToolResult` output for dashboard tools is unchanged (tool message equality).
- No lockfile or package.json changes.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- GENUI-02's two named first builders (contract list and portfolio dashboard) are in the registry and tested.
- Open risk: real dashboard payloads may differ from the FE mocks (D4). End-of-phase UAT should open a live portfolio dashboard in chat. The builder handles unknown shapes safely: it shows a table only and no chart.
- Nothing has been pushed. `/gsd-ship` opens the backend PR (base `mcp`).

---
*Phase: 05-a2ui-generative-ui-in-ai-chat*
*Completed: 2026-12-07*

## Self-Check: PASSED

- All 6 created backend files exist; commits 4cd93781, 36c9bba1, e9244450, 1fefb311 are ancestors of feat/a2ui-surfaces HEAD.
