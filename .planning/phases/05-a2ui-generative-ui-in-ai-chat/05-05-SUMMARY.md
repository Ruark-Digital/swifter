---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 05
subsystem: ui
tags: [a2ui, react, shadcn, recharts, json-pointer, error-boundary, vitest, security]

requires:
  - phase: 05-02
    provides: "parseMcpStream a2ui case, tracer surfaceStore (createSurface only) and tracer A2uiSurface, MessageContainer surfaces mount, contract-list golden fixture"
  - phase: 05-04
    provides: "confirm-card wire shape (Card/Column/Table/Badge/Row/Button, Button disabled bound to /inert, action.event.{name,context})"
provides:
  - "resolvePointer.ts: resolvePointer(root, pointer), setPointer(root, pointer, value), MAX_POINTER_SEGMENTS = 32, shared hasOwn/isPlainObject helpers"
  - "surfaceStore.ts: full A2UI v1.0 reducer (createSurface strict, updateComponents, updateDataModel, deleteSurface), MAX_COMPONENTS = 300; existing exports and actions unchanged"
  - "catalog.tsx: CATALOG (Card, Column, Row, Text, Badge, Button, Table, Chart), CatalogContext, CatalogProps, childIds, MAX_CHILDREN/MAX_TABLE_COLUMNS/MAX_TABLE_ROWS/MAX_CHART_POINTS"
  - "A2uiSurface.tsx: A2uiSurface({ surface, onAction? }), MAX_RENDER_DEPTH = 12"
  - "SurfaceErrorBoundary.tsx: per-surface boundary, wrapped around each A2uiSurface in MessageContainer"
affects: [05-07, 05-09]

actuals:
  tokens: 12150
  tasks: 2
  commits: 4
plan_head_before: b0c58f9ed6bae78b547b95a80ba23c33946c2cc7
plan_head_after: 0b19f576569de6f7ff1a643c822863eaa6177f19

tech-stack:
  added: []
  patterns:
    - "Render tree precomputed from root: each component id is kept under the first parent that reaches it, depth-capped, so every id renders at most once per surface"
    - "Catalog components read named props only and map enums through fixed own-key lookups (pick helper)"
    - "Data-model writes are copy-on-write through setPointer; blocked segments return the original root"

key-files:
  created:
    - src/components/layouts/AIChatWidget/a2ui/resolvePointer.ts
    - src/components/layouts/AIChatWidget/a2ui/catalog.tsx
    - src/components/layouts/AIChatWidget/a2ui/SurfaceErrorBoundary.tsx
    - src/components/layouts/AIChatWidget/a2ui/__tests__/resolvePointer.test.ts
    - src/components/layouts/AIChatWidget/a2ui/__tests__/surfaceStore.test.ts
    - src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx
  modified:
    - src/components/layouts/AIChatWidget/a2ui/surfaceStore.ts
    - src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx
    - src/components/layouts/AIChatWidget/components/MessageContainer.tsx

key-decisions:
  - "Render tree is precomputed (first parent wins, depth 12) instead of a per-path visited set: a per-path set lets shared children fan out exponentially (a 300-component DAG could expand 50^11 times), and lazily mutating a set during render breaks under the app's React.StrictMode double render"
  - "Button label is read from the child Text's resolved text, not rendered through renderChild, so no <p> lands inside <button>"
  - "A2uiSurface onAction is (component: A2uiComponent) => void for now; 05-07 reshapes it to (action: A2uiClientAction) => Promise<void> | void"
  - "DynamicString accepts string/number/boolean from @path (stringified); a literal non-string, @call or any object resolves to empty"
  - "Badge falls back to secondary and Button to the primary (default) variant for missing or unknown enum values"

patterns-established:
  - "Reducer drop path: every rejection goes through dropMessage -> console.warn('[a2ui] dropped message', reason)"
  - "Renderer warnings: '[a2ui] dropped unknown component type' (once per surface and type), '[a2ui] dropped table: too many rows', '[a2ui] surface render failed'"

requirements-completed: [GENUI-01, GENUI-04, GENUI-05]

coverage:
  - id: D1
    description: "Guarded RFC 6901 resolver and copy-on-write setter: ~1/~0 unescape, own-property walk, blocked __proto__/constructor/prototype, 32-segment cap, no Object.prototype pollution"
    requirement: GENUI-04
    verification:
      - kind: unit
        ref: "src/components/layouts/AIChatWidget/a2ui/__tests__/resolvePointer.test.ts (17 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Full A2UI v1.0 reducer: strict createSurface (version, one op key, catalog, root, unique ids, 300 cap, duplicate surfaceId ignored), updateComponents, updateDataModel (never moves a surface), deleteSurface, reset, junk fuzz, arrival order"
    requirement: GENUI-01
    verification:
      - kind: unit
        ref: "src/components/layouts/AIChatWidget/a2ui/__tests__/surfaceStore.test.ts (22 tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Catalog renderer: golden contract list and confirm-card shape render; unknown types dropped and warned; markup and hostile keys inert; cycle, depth 12, missing child, @call, 200-row and 12-column limits; Badge tones; Chart drops non-numeric points; Button label and disabled"
    requirement: GENUI-04
    verification:
      - kind: unit
        ref: "src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx#A2uiSurface catalog renderer (15 tests)"
        status: pass
      - kind: other
        ref: "! grep -rnE \"dangerouslySetInnerHTML|innerHTML|eval\\(|new Function\" src/components/layouts/AIChatWidget/a2ui --include=*.ts --include=*.tsx --exclude-dir=__tests__"
        status: pass
    human_judgment: false
  - id: D4
    description: "A surface that throws or has an unknown root renders nothing while the message markdown stays visible"
    requirement: GENUI-04
    verification:
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx#MessageContainer surface fallback (2 tests)"
        status: pass
    human_judgment: false
  - id: D5
    description: "05-02 tracer widget flow and parser unchanged"
    requirement: GENUI-05
    verification:
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx (4 tests)"
        status: pass
      - kind: unit
        ref: "src/lib/__tests__/parseMcpStream.test.ts (10 tests)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Visual fit of Badge, Row of Buttons and the bar Chart inside the 420px chat bubble (spacing, chart height, dark mode)"
    requirement: GENUI-04
    verification: []
    human_judgment: true
    rationale: "Layout and styling are judged by eye; jsdom renders recharts at zero size and no test asserts visuals"

duration: 13min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 05: Fail-safe A2UI catalog renderer Summary

**The A2UI surface store now applies all four v1.0 server messages with guarded JSON Pointer writes, and surfaces render only through an eight-type shadcn catalog (Card, Column, Row, Text, Badge, Button, Table, Chart). Unknown types, cycles, over-deep or oversized surfaces and hostile props are dropped or made inert, and a per-surface error boundary keeps the markdown visible when a surface throws.**

## Performance

- **Duration:** ~13 min
- **Started:** 2026-12-07T11:31:46Z
- **Completed:** 2026-12-07T11:45:00Z
- **Tasks:** 2 (TDD, RED then GREEN each)
- **Files modified:** 9 (6 created, 3 modified)

## Accomplishments
- `resolvePointer.ts`: RFC 6901 resolve and copy-on-write set. Own properties only, blocked `__proto__`/`constructor`/`prototype`, strict array indexes, 32-segment cap. A write with a blocked or invalid path warns and returns the original root.
- `surfaceStore.ts`: one `applyMessage` dispatcher with exactly-one-operation enforcement. `createSurface` now also requires a `root` component, unique ids and at most 300 components. `updateComponents` merges by id under the 300 cap. `updateDataModel` writes through `setPointer`. `deleteSurface` removes. Owning `messageId` and `seq` never change after creation. The `apply`/`reset` actions and all 05-02 exports are unchanged.
- `catalog.tsx`: explicit-prop catalog. Enums go through own-key lookups, strings render as React text, and no component spreads JSON. Limits: 50 children, 12 table columns, more than 200 rows drops the table, 50 chart points with non-finite or non-numeric values filtered out.
- `A2uiSurface.tsx`: renders from `root` through `CATALOG` own keys only. A precomputed render tree handles cycles, shared children, missing ids and depth beyond `MAX_RENDER_DEPTH = 12`. An unknown type warns once per surface and type.
- `SurfaceErrorBoundary.tsx` wraps each surface in `MessageContainer` (the key moved to the boundary). The markdown block is untouched.

## Task Commits

1. **Task 1: Guarded JSON Pointer resolver and full v1.0 surface reducer**: RED `2bab51703` (test), GREEN `43a69b4a0` (feat)
2. **Task 2: Catalog-driven renderer, unknown-type dropping, guards and the error boundary**: RED `fb67f9841` (test), GREEN `0b19f5765` (feat)

**Plan metadata:** the docs(05-05) commit of this SUMMARY.

## TDD Gate Compliance

- **Task 1 RED:** `NO_COLOR=1 pnpm exec vitest run src/components/layouts/AIChatWidget/a2ui/__tests__/surfaceStore.test.ts -t "changes only the key at the path" --reporter=tap-flat` exited 1. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`) for "surfaceStoreReducer: updateDataModel > changes only the key at the path". Semantic assessment: the target ran and failed on its planned assertion (`expected 'pending' to be 'confirmed'`) because the tracer reducer handled only `createSurface`. There was no load, syntax or fixture error. The unfiltered run of both files was 19 failing and 20 passing, with every failure on an assertion.
  - The first unfiltered capture was classified `INVALID_RED (invalid_record)` because object `toEqual` diffs print multi-line TAP. The target assertion was changed to equivalent scalar checks (`status`, `statusLabel`, sorted key list), and the evidence was re-captured filtered to the target. GREEN did not start until the valid record existed.
- **Task 2 RED:** `NO_COLOR=1 pnpm exec vitest run src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx -t "drops an unknown component type with a warning" --reporter=tap-flat` exited 1, and the classifier returned `RED_EVIDENCE_OK` (`target_test_failed`). Semantic assessment: the target ran, its sibling and no-iframe assertions passed against the tracer, and it failed on the planned assertion (no warning naming `Iframe`) because the tracer dropped unknown types silently. The unfiltered run was 11 failing and 6 passing.
- Both RED commits include a signature-only stub (`resolvePointer.ts` for Task 1, an empty `CATALOG` in `catalog.tsx` for Task 2). Without them, the missing modules would cause load failures, which the gate treats as INVALID_RED. The GREEN commits replaced both stubs.
- **GREEN:** 70/70 tests across the AIChatWidget tests and the parser tests.
- No REFACTOR commits.

## Verification

| Check | Result |
|-------|--------|
| Baseline before changes: `vitest run src/components/layouts/AIChatWidget src/lib/__tests__/parseMcpStream.test.ts` | 14 passed |
| Task 1 verify: resolvePointer + surfaceStore + contractListSurface tests | 43 passed, no FAIL |
| Task 2 / plan verify: `vitest run src/components/layouts/AIChatWidget src/lib/__tests__/parseMcpStream.test.ts` | 5 files, 70 passed, no FAIL |
| Negative grep (raw HTML / eval / new Function in non-test a2ui sources) | no match |
| `tsc -p tsconfig.app.json --noEmit` | 0 errors at baseline and at the end (no AIChatWidget lines) |
| `MAX_COMPONENTS = 300` grep | 1 |
| `__proto__` in resolvePointer.ts | 3 |
| `<SurfaceErrorBoundary` in MessageContainer.tsx | 1 |
| Catalog key lines `^\s+(Card|Column|Row|Text|Badge|Button|Table|Chart):` | 8 |
| `MAX_RENDER_DEPTH = 12` grep | 1 |
| `git diff --stat b0c58f9ed -- package.json pnpm-lock.yaml` | empty |
| React/recharts warnings in the A2uiSurface test stderr | none |

## Action-callback API for 05-07

- `A2uiSurface({ surface, onAction? })` with `onAction?: (component: A2uiComponent) => void`.
- The catalog Button sets `onClick` to `() => ctx.onAction(component)` only when `onAction` is provided. With no `onAction`, the button has no click handler. It is disabled only when `disabled` resolves to exactly `true`. `component` is the raw Button JSON, so `component.id` is the `sourceComponentId` and `component.action.event.{name, context}` is the unresolved event. `ctx.surface` holds `surfaceId` and `dataModel`.
- `CatalogContext` = `{ surface, resolveString, resolveBoolean, resolveBinding, renderChild, onAction? }`. 05-07 plans to add `inert: boolean`, change the prop to `(action: A2uiClientAction) => Promise<void> | void`, and build the action (resolving `context` through `resolveBinding`) inside `A2uiSurface`.
- `MessageContainer` does not pass `onAction` yet. 05-07 adds `onSurfaceAction`.

## Files Created/Modified
- `src/components/layouts/AIChatWidget/a2ui/resolvePointer.ts`: pointer resolve/set, shared `hasOwn`/`isPlainObject`
- `src/components/layouts/AIChatWidget/a2ui/surfaceStore.ts`: full v1.0 reducer, `MAX_COMPONENTS`, re-exports `hasOwn`
- `src/components/layouts/AIChatWidget/a2ui/catalog.tsx`: `CATALOG`, `CatalogContext`, `CatalogProps`, `childIds`, limit constants
- `src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx`: catalog-driven renderer, `MAX_RENDER_DEPTH`
- `src/components/layouts/AIChatWidget/a2ui/SurfaceErrorBoundary.tsx`: per-surface boundary
- `src/components/layouts/AIChatWidget/components/MessageContainer.tsx`: boundary wrap around each surface
- `src/components/layouts/AIChatWidget/a2ui/__tests__/resolvePointer.test.ts`: 17 tests
- `src/components/layouts/AIChatWidget/a2ui/__tests__/surfaceStore.test.ts`: 22 tests, including the "reset clears every surface" case that 05-02 left untested
- `src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx`: 17 tests

## Decisions Made
See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Precomputed render tree instead of a per-path visited set**
- **Found during:** Task 2
- **Issue:** The plan's `renderNode(id, depth, visited)` with "an id already on the current path" stops cycles but not fan-out through shared children. Twelve levels of Columns that each list the same next-level ids re-render exponentially (T-05-21 DoS). A set mutated during render also breaks under the app's `React.StrictMode` double render.
- **Fix:** `buildRenderTree` walks from `root` once (memoized on `surface.components`) and records the first parent of each id within `MAX_RENDER_DEPTH` levels. `renderNode(id, parent)` renders an id only under that parent. Cycles, shared children, missing ids and over-deep chains render nothing, and each id renders at most once.
- **Files modified:** A2uiSurface.tsx, catalog.tsx (`childIds`)
- **Verification:** self-reference, 20-level chain (exactly 12 Columns rendered) and missing-child tests pass
- **Committed in:** 0b19f5765

**2. [Rule 3 - Blocking] Signature-only stubs in the RED commits**
- **Found during:** Task 1 and Task 2 RED
- **Issue:** Importing modules that did not exist yet would cause load failures, which the RED gate rejects.
- **Fix:** RED commits carry a `resolvePointer.ts` stub (returns undefined / the root) and an empty `CATALOG`. GREEN replaced both.
- **Committed in:** 2bab51703, fb67f9841

**3. [Rule 3 - Blocking] Scalar target assertion for the TAP evidence gate**
- **Found during:** Task 1 RED
- **Issue:** The `toEqual` object diff produced multi-line TAP, so the record was classified `invalid_record`.
- **Fix:** The assertion was replaced with equivalent scalar checks, and the evidence was captured filtered to the target test.
- **Committed in:** 2bab51703

**4. [Scope note] updateComponents "lose root" check not added**
- `updateComponents` only replaces or adds components by id and never removes one. Every stored surface was created with `root`, so the result cannot lose `root`. The check would be unreachable, so it was left out (CLAUDE.md: no handling for impossible scenarios). The 300-component cap is enforced and tested.

---

**Total deviations:** 3 auto-fixed (1 missing critical, 2 blocking) plus 1 scope note. **Impact:** one stronger DoS guard than planned; no scope creep, no new packages.

## Issues Encountered
- `git commit` prints `failed to delete .git/worktrees/...: Permission denied` for unrelated sibling worktrees during auto-prune. This is harmless; all commits landed.
- jsdom renders recharts at zero size, so the Chart test checks the `data-chart` container and the data handed to `BarChart`. It uses a pass-through `vi.mock("recharts")` that records the prop and still renders the real chart.

## Known Stubs
None. Both RED stubs were replaced in the GREEN commits.

## Threat model mitigations
- T-05-19: explicit prop picking, enums through fixed lookups, strings only as text children, no URL props. Tests inject markup and `dangerouslySetInnerHTML`/`style`/`onClick`/`href` keys. The negative grep is clean.
- T-05-20: own-property walks, blocked segments on read and write, copy-on-write sets via spread (an own `__proto__` key is copied as data). Pollution asserted in both test files.
- T-05-21: depth 12, first-parent render tree, 300 components, 200 rows, 12 columns, 50 children, 50 chart points.
- T-05-22: type lookup restricted to own keys of `CATALOG`; unknown types are warned and dropped.
- T-05-23: `SurfaceErrorBoundary` per surface; the test forces a throw and the markdown survives.
- T-05-24 / T-05-SC: no installs; package.json and pnpm-lock.yaml unchanged.

## User Setup Required
None. No external service configuration is required.

## Next Phase Readiness
- 05-07 can wire clicks through `ctx.onAction` (see "Action-callback API for 05-07"). The confirm-card component shape from the 05-04 golden fixture already renders, with an inline copy in `A2uiSurface.test.tsx`. 05-07 still creates the FE fixture file.
- 05-09 can rely on the unchanged contract-list fixture and the 4 widget tests.

## Self-Check: PASSED

- All 6 created files exist on disk.
- Commits 2bab51703, 43a69b4a0, fb67f9841 and 0b19f5765 are ancestors of HEAD on feat/epic-heyrovsky-350ae9.
- `git rev-list --count b0c58f9ed..HEAD` = 4 (before this SUMMARY commit).

---
*Phase: 05-a2ui-generative-ui-in-ai-chat*
*Completed: 2026-12-07*
