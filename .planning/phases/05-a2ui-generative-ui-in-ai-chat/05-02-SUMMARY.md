---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 02
subsystem: ui
tags: [a2ui, sse, chat, react, vitest, generative-ui]

requires:
  - phase: 05-01
    provides: "event: a2ui SSE frame and the golden wire fixture test/fixtures/a2ui/contract-list.golden.sse (mcp repo, feat/a2ui-surfaces)"
provides:
  - "src/lib/parseMcpStream.ts: parser extracted from App.tsx, `a2ui` case, onSurface 5th param, MAX_A2UI_EVENT_CHARS = 262144, McpDocument type"
  - "AIChatWidget/a2ui/surfaceStore.ts: A2UI v1.0 pin, types, surfaceStoreReducer (createSurface only), initialSurfaceStore, selectSurfacesByMessage, hasOwn helper"
  - "AIChatWidget/a2ui/A2uiSurface.tsx: tracer renderer for Card, Column, Text, Table"
  - "onStreamMessage 5th param onSurface (App.tsx + AIChatWidget); MessageContainer `surfaces` prop rendered under the markdown in data-testid=a2ui-surfaces"
  - "FE copy of the golden fixture, byte-identical to the mcp repo"
affects: [05-05, 05-07, 05-09]

actuals:
  tokens: 8700
  tasks: 2
  commits: 3
plan_head_before: 52251b38f3e5966c1cf93632783ca4129c3f4534
plan_head_after: c41525751b82891fbc990189f12a0f4ffde5fac1

tech-stack:
  added: []
  patterns:
    - "Surfaces live in a side store keyed by surfaceId, each tagged with its owning assistant message id and an arrival seq"
    - "Renderer picks props explicitly and renders strings only as React text children; JSON Pointer walk over own properties only"
    - "Widget tests drive the real parser with `new Response(text)` into the real AIChatWidget"

key-files:
  created:
    - src/lib/parseMcpStream.ts
    - src/lib/__tests__/parseMcpStream.test.ts
    - src/components/layouts/AIChatWidget/a2ui/surfaceStore.ts
    - src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx
    - src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx
    - src/components/layouts/AIChatWidget/__tests__/fixtures/contract-list.golden.sse
  modified:
    - src/App.tsx
    - src/components/layouts/AIChatWidget/index.tsx
    - src/components/layouts/AIChatWidget/components/MessageContainer.tsx

key-decisions:
  - "Own-property checks use Object.prototype.hasOwnProperty.call (exported `hasOwn` helper) because tsconfig lib is ES2020 and Object.hasOwn is ES2022"
  - "Surface store records are null-prototype objects (components, surfaces and the by-message selector) so ids like __proto__ cannot reach Object.prototype"
  - "Text resolution is strict per plan: a string literal or an @path lookup that yields a string, else empty; table cells accept string, number or boolean"

patterns-established:
  - "Pin comment `A2UI spec pinned: v1.0` lives in surfaceStore.ts; constants A2UI_VERSION and SWIFTPRO_CATALOG_ID are the single source for the FE"

requirements-completed: [GENUI-01, GENUI-04, GENUI-05]

coverage:
  - id: D1
    description: "Golden a2ui frame pushed through the real parser into the real widget renders the contract table under the markdown, every value equal to the fixture, raw ObjectId absent from the DOM"
    requirement: GENUI-01
    verification:
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx#golden a2ui frame renders the contract table under the markdown"
        status: pass
    human_judgment: false
  - id: D2
    description: "Edge cases: two surfaces on one message render in arrival order; a surface with no markdown still renders (including while loading); malformed a2ui payloads produce no surface and no error"
    requirement: GENUI-01
    verification:
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx#two surfaces render in arrival order"
        status: pass
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx#surface shows when the answer has no markdown"
        status: pass
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx#malformed a2ui payloads are ignored"
        status: pass
    human_judgment: false
  - id: D3
    description: "Extracted parser keeps content/tool/document_ready/[DONE]/bad-JSON/body-less behavior and handles split, malformed and oversize a2ui frames"
    requirement: GENUI-05
    verification:
      - kind: unit
        ref: "src/lib/__tests__/parseMcpStream.test.ts (10 tests)"
        status: pass
      - kind: other
        ref: "pnpm exec vitest run src/App.test.tsx"
        status: pass
    human_judgment: false
  - id: D4
    description: "Visual fit of the surface card and table inside the chat bubble (padding, width, dark mode)"
    requirement: GENUI-04
    verification: []
    human_judgment: true
    rationale: "Layout and styling inside the 420px bubble are judged by eye; no test asserts them"

duration: 20min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 02: FE A2UI contract-list surface (tracer) Summary

**The AI chat widget now handles `event: a2ui`: the extracted `parseMcpStream` hands the payload to a surface reducer keyed by surfaceId, and `MessageContainer` renders a shadcn Card/Table under the assistant's markdown. The shared golden wire bytes from 05-01, pushed through the real parser into the real widget, render with every value equal to the fixture.**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-12-07T10:48:12Z
- **Completed:** 2026-12-07T11:08:00Z
- **Tasks:** 2
- **Files modified:** 9 (6 created, 3 modified)

## Accomplishments
- `parseMcpStream` moved verbatim out of `App` into `src/lib/parseMcpStream.ts` with one new `a2ui` case (object with array `messages` calls `onSurface`), plus the 262144-code-unit cap on a2ui data lines.
- `surfaceStore.ts`: v1.0 pin, catalog `swiftpro.tech:chat/v1`, a pure reducer that accepts only valid `createSurface` messages (warns and drops the rest, never throws), `reset`, and `selectSurfacesByMessage` sorted by arrival.
- `A2uiSurface.tsx`: Card, Column, Text, Table from the `root` component; `@path` bindings resolved over own properties only, skipping `__proto__`/`constructor`/`prototype`; visited-id guard; unknown components render nothing.
- Widget wiring: `useReducer` store, `onSurface` dispatches `{type:"apply", messageId: aiMessageId}`, reset clears surfaces, messages with only a surface stay visible while loading.

## Task Commits

1. **Task 1: End-to-end contract-list surface (tracer)**: `a51da11af` (feat). Tracer gate: auto mode is active (`workflow.auto_advance: true`), so the automated verify was re-run (4/4 tests, tsc clean for the touched files) and expansion went ahead.
2. **Task 2: Parser unit tests and a2ui size cap (TDD)**: RED `a97f6ccbc` (test), GREEN `c41525751` (feat)

**Plan metadata:** the docs(05-02) commit of this SUMMARY.

## TDD Gate Compliance

- **RED:** `NO_COLOR=1 pnpm exec vitest run src/lib/__tests__/parseMcpStream.test.ts --reporter=tap-flat` exited 1 with 10 tests: 8 passing, 2 failing. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (reason `target_test_failed`) for the target "drops an oversize a2ui data line with a warning and still delivers the next content". Semantic assessment: the target ran and failed on its planned assertion, `onSurface.mock.calls.length` was 1 and not 0, because no size cap existed yet. The other failure was the `MAX_A2UI_EVENT_CHARS` export check (undefined, not 262144). There were no load or syntax errors, because the test uses a namespace import. The 8 passing cases pin behavior the extraction already had (content, tool, document_ready, split a2ui, bad JSON, malformed a2ui, [DONE], body-less fallback).
  - The first RED run with `--reporter=tap` was classified `INVALID_RED (invalid_record)` because `not.toHaveBeenCalled()` prints a multi-line message that breaks TAP. The assertion was changed to a count check with the same meaning, and the evidence was re-captured with `tap-flat`. GREEN was not started until the valid record existed.
- **GREEN:** 10/10 parser tests plus 4/4 widget tests pass.
- No REFACTOR commit was needed.

## Verification

| Check | Result |
|-------|--------|
| `pnpm exec vitest run src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx` | 4 passed |
| `pnpm exec vitest run src/lib/__tests__/parseMcpStream.test.ts src/components/layouts/AIChatWidget/__tests__` | 14 passed, no FAIL |
| `pnpm exec vitest run src/App.test.tsx` (regression for the App import change) | passed |
| `tsc -p tsconfig.app.json --noEmit`, filtered to App.tsx / parseMcpStream / AIChatWidget | no error lines. Baseline before changes: 0 errors, final: 0 errors |
| Acceptance greps | `const parseMcpStream` in App.tsx: 0; import from `@/lib/parseMcpStream`: 1; `case 'a2ui'`: 1; pin comment: 1; `data-testid="a2ui-surfaces"`: 1; `MAX_A2UI_EVENT_CHARS = 262144`: 1; 10 `it(` cases |
| `git diff --stat -- src/hooks/useAIChat.ts` | empty |
| `package.json` / `pnpm-lock.yaml` | unchanged (`pnpm install --frozen-lockfile` succeeded) |
| Fixture | `cmp` of the committed blob against the mcp repo file: identical (934 bytes, LF) |

## Files Created/Modified
- `src/lib/parseMcpStream.ts`: extracted parser, `a2ui` case, size cap, `McpDocument`
- `src/lib/__tests__/parseMcpStream.test.ts`: 10 unit tests
- `src/components/layouts/AIChatWidget/a2ui/surfaceStore.ts`: types, constants, reducer, selector
- `src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx`: tracer renderer
- `src/components/layouts/AIChatWidget/__tests__/contractListSurface.test.tsx`: 4 widget tests
- `src/components/layouts/AIChatWidget/__tests__/fixtures/contract-list.golden.sse`: golden wire frame
- `src/App.tsx`: inline parser removed, imports added, `onSurface` 5th param threaded through
- `src/components/layouts/AIChatWidget/index.tsx`: prop type, `useReducer`, dispatch on surface, reset, `surfaces` prop, list filter
- `src/components/layouts/AIChatWidget/components/MessageContainer.tsx`: `surfaces` prop and mount under the markdown

## Decisions Made
See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `Object.hasOwn` replaced with a `hasOwnProperty.call` helper**
- **Found during:** Task 1
- **Issue:** `tsconfig.app.json` uses `lib: ES2020`, which has no `Object.hasOwn` (ES2022). The tsc verify would have failed.
- **Fix:** `surfaceStore.ts` exports `hasOwn(obj, key)`, built on `Object.prototype.hasOwnProperty.call`. The renderer uses it for component lookups, pointer walks and row cells.
- **Files modified:** surfaceStore.ts, A2uiSurface.tsx
- **Verification:** tsc reports no errors; the widget tests pass.
- **Committed in:** a51da11af

**2. [Rule 3 - Blocking] RED assertion reshaped for the TAP evidence gate**
- **Found during:** Task 2 RED
- **Issue:** `expect(onSurface).not.toHaveBeenCalled()` produces a multi-line failure message that the TAP adapter rejects (`invalid_record`).
- **Fix:** Replaced it with `expect(onSurface.mock.calls.length).toBe(0)`. The meaning is the same.
- **Files modified:** src/lib/__tests__/parseMcpStream.test.ts
- **Verification:** classifier `RED_EVIDENCE_OK`
- **Committed in:** a97f6ccbc

---

**Total deviations:** 2 auto-fixed (2 blocking). **Impact:** none on behavior or scope.

## Issues Encountered
- Pre-existing lint error: `no-constant-condition` on `while (true)` in the parser loop. ESLint reports the same error on the pre-change `App.tsx` (line 201). The loop moved verbatim into `parseMcpStream.ts`, so the repo-wide lint count is unchanged. It was not fixed, to keep the extraction verbatim. There are no commit hooks in this repo.
- `git commit` prints `failed to delete .git/worktrees/...: Permission denied` for two unrelated sibling worktrees during auto-prune. This is harmless; all commits landed.

## Known Stubs
None.

## Threat model mitigations
- T-05-06: strings render only as React text children; props are picked explicitly; no raw HTML and no evaluation. The surface wrapper adds no attributes built from surface data.
- T-05-07: component, surface and selector maps use null prototypes. The pointer walk uses own properties only and skips `__proto__`/`constructor`/`prototype`.
- T-05-08: a 262144-code-unit cap per a2ui data line (tested); malformed JSON is skipped; the reducer never throws; a visited-id guard stops cycles.
- T-05-09: the widget test asserts `6aa979d2f9208cda9d727dc0` is absent from `document.body.textContent`.
- T-05-SC: frozen-lockfile install only, no new packages.

## Not covered by a test
- "Resetting the chat clears all surfaces": `clearMessages` dispatches `{type:"reset"}`, and the reducer returns `initialSurfaceStore`. The plan's 4 widget cases do not exercise the reset button. 05-05 expands the reducer tests and can cover it.

## User Setup Required
None. No external service configuration is required.

## Next Phase Readiness
- 05-05 can grow `surfaceStoreReducer` (updateComponents, updateDataModel, deleteSurface) and the catalog in `A2uiSurface.tsx` without changing the wiring.
- 05-07 (userAction) can target a surface by surfaceId whatever message owns it.
- 05-09 can diff `src/components/layouts/AIChatWidget/__tests__/fixtures/contract-list.golden.sse` against the mcp fixture; they are identical today.

## Self-Check: PASSED

- All 6 created files exist on disk.
- Commits a51da11af, a97f6ccbc and c41525751 are ancestors of HEAD on feat/epic-heyrovsky-350ae9.
- `git rev-list --count 52251b38f..HEAD` = 3 (before this SUMMARY commit).

---
*Phase: 05-a2ui-generative-ui-in-ai-chat*
*Completed: 2026-12-07*
