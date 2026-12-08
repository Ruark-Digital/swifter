---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 01
subsystem: api
tags: [a2ui, sse, chat, node-test, mcp, chatlog]

requires: []
provides:
  - "event: a2ui SSE frame ({tool, tool_call_id, messages}) after tool_result for getContracts/getContractsMe"
  - "a2uiSurfaces.js: A2UI v1.0 builder registry, contract-list builder, validateA2uiMessages, LIMITS, projectToolResult/renderFromProjection, summarizeSurface"
  - "toolResultEnvelopes.js: extractText, dateOnly, parseContractListEnvelope shared by formatter and builder"
  - "surfaceProjectionCache so tool-cache hits still stream a surface with a fresh surfaceId"
  - "executeTools 8th param surfaceSink; ChatLog payload `surfaces` summary (no rows)"
  - "Golden wire fixture test/fixtures/a2ui/contract-list.golden.sse for the FE tracer (05-02)"
affects: [05-02, 05-03, 05-04, 05-06, 05-08]

actuals:
  tokens: 10500
  tasks: 3
  commits: 5
plan_head_before: 43e0a947b00f3bbd011bdca936c4b6276093b20e
plan_head_after: 840b33caad863cb8211af022e12c77dfff28dae7

tech-stack:
  added: []
  patterns:
    - "Builder = { kind, project(raw, ctx), render(projection, { surfaceId }) }; surfaceId = <prefix>-<randomUUID>"
    - "Surface path wrapped in try/catch: a builder failure emits nothing and never changes the tool message"
    - "Shared envelope parser so text formatter and surface cannot drift"

key-files:
  created:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/a2uiSurfaces.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/toolResultEnvelopes.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-surfaces.test.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-stream.test.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-chatlog.test.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/fixtures/a2ui/contract-list.golden.sse
  modified:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/chatService.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/chatLogger.js

key-decisions:
  - "Contract-list projection carries an extra `available` count (contracts with an _id) so the 'Showing K of N' footnote survives row capping and byte-limit halving, including on cache replay"
  - "summarizeSurface derives kind from an inverse of the surfaceId prefix map; only contracts -> contract_list is registered now (confirm/dashboard prefixes left to 05-04/05-08)"
  - "executeTools uses a local writeSurface helper so fresh and cache-hit a2ui frames share the write + surfaceSink push"
  - "Dependencies installed with `pnpm install --frozen-lockfile` (primary command worked; npm fallback not used)"

patterns-established:
  - "Tests that need new exports use a namespace import so RED fails by assertion, not module load"

requirements-completed: [GENUI-01, GENUI-02, GENUI-05]

coverage:
  - id: D1
    description: "Streaming getContracts writes tool_result then an a2ui frame whose surface is byte-identical to the shared golden fixture"
    requirement: GENUI-01
    verification:
      - kind: unit
        ref: "test/a2ui-surfaces.test.js#golden: contract list surface matches the shared wire fixture"
        status: pass
      - kind: integration
        ref: "test/a2ui-surfaces.test.js#executeTools streams a2ui after tool_result for getContracts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Deterministic contract-list builder from raw results via the shared envelope parser; empty/invalid input yields no surface; no 24-hex ids; formatter output unchanged"
    requirement: GENUI-02
    verification:
      - kind: unit
        ref: "test/a2ui-surfaces.test.js#envelope variants produce the same rows the text formatter lists"
        status: pass
      - kind: unit
        ref: "test/a2ui-surfaces.test.js#empty or invalid input builds no surface"
        status: pass
      - kind: unit
        ref: "test/a2ui-surfaces.test.js#surface JSON contains no 24-hex id"
        status: pass
      - kind: unit
        ref: "test/readable-entity-references.test.js"
        status: pass
    human_judgment: false
  - id: D3
    description: "Size limits (50 rows, 200 code points, 65536 bytes with halving) and structural v1.0 validation"
    requirement: GENUI-02
    verification:
      - kind: unit
        ref: "test/a2ui-surfaces.test.js#payload stays within 65536 UTF-8 bytes when every cell is 1000 characters"
        status: pass
      - kind: unit
        ref: "test/a2ui-surfaces.test.js#validateA2uiMessages accepts the golden messages and rejects structural violations"
        status: pass
    human_judgment: false
  - id: D4
    description: "Cache-hit replay, distinct surfaceIds per call, and builder-failure isolation in executeTools"
    requirement: GENUI-01
    verification:
      - kind: integration
        ref: "test/a2ui-stream.test.js#cache hit still emits a2ui with a fresh surfaceId"
        status: pass
      - kind: integration
        ref: "test/a2ui-stream.test.js#two calls produce distinct surfaceIds"
        status: pass
      - kind: integration
        ref: "test/a2ui-stream.test.js#throwing builder leaves the tool message unchanged"
        status: pass
    human_judgment: false
  - id: D5
    description: "Chat log payload carries a summary-only surfaces list and console metadata surfaceCount, never row values"
    requirement: GENUI-05
    verification:
      - kind: unit
        ref: "test/a2ui-chatlog.test.js#buildChatLogPayload keeps a summary-only surfaces list, capped at 20"
        status: pass
      - kind: unit
        ref: "test/a2ui-chatlog.test.js#logChatInteraction metadata carries surfaceCount and never row values"
        status: pass
      - kind: integration
        ref: "test/a2ui-chatlog.test.js#executeTools pushes one summary per emitted a2ui frame into the surface sink"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 01: Backend A2UI contract-list surface Summary

**The mcp chat service now streams a deterministic A2UI v1.0 contract-list table as `event: a2ui` after each getContracts/getContractsMe tool_result. The table is built in code from the raw result through the same envelope parser as the text formatter. It is size-capped, validated, replayed on tool-cache hits, and recorded in the chat log as a row-free summary.**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-12-07T10:34:03Z
- **Completed:** 2026-12-07T10:44:20Z
- **Tasks:** 3
- **Files modified:** 8 (backend), plus this SUMMARY and deferred-items.md (FE planning)

## Where the code lives

- **Worktree:** `C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui`
- **Branch:** `feat/a2ui-surfaces` (from `origin/mcp` at `43e0a947`, unchanged since planning, so line refs matched). The PR goes to `mcp` later via `/gsd-ship`. Nothing pushed.
- The main checkout `C:/Users/ADEOLA/Documents/GitHub/swifter-backend` is still on `dev` (verified).
- **Install:** `pnpm install --frozen-lockfile --dir <worktree>` worked. No manifest or lockfile changed (`git diff --quiet -- package.json package-lock.json pnpm-lock.yaml` exits 0).

## Test counts

| Run | tests | pass | fail |
|-----|-------|------|------|
| Baseline `npm test` (untouched origin/mcp) | 475 | 474 | 1 (pre-existing) |
| Final `npm test` | 496 | 495 | 1 (same pre-existing) |

There are 21 new tests: 13 in a2ui-surfaces, 3 in a2ui-stream and 5 in a2ui-chatlog. The one failure is `contract-attachments.test.js` "postFileUpload is sent as multipart/form-data..." (`Failed to parse body as FormData`). It already fails on the baseline before any change and is logged in `deferred-items.md`. The chained smoke import passes when run on its own (exit 0).

## Accomplishments
- `event: a2ui` frame `{tool, tool_call_id, messages:[createSurface]}` with catalog `swiftpro.tech:chat/v1`, byte-identical to the shared golden fixture
- `parseContractListEnvelope` shared by `formatContractListResponse` and the builder. The formatter's text output is unchanged (readable-entity-references tests pass).
- LIMITS: 50 rows with "Showing K of N", 200-code-point cells cut without splitting surrogate pairs, and a 65536-byte cap that halves rows. A structural `validateA2uiMessages` check runs before every emit.
- `surfaceProjectionCache` replays a surface with a fresh surfaceId on a tool-cache hit. A throwing builder emits nothing and leaves the tool message unchanged.
- `surfaceSink`, then `handleStreamingChat`, then `logChatInteraction({ surfaces })`. chatLogger keeps only `{tool, surfaceId, kind, componentTypes, rowCount}` (at most 20) and logs `surfaceCount`.

## Task Commits (backend repo, branch feat/a2ui-surfaces)

1. **Task 1: End-to-end contract-list surface (tracer)**: `815462b0` (feat). Tracer gate: auto mode, re-ran the automated verify and it passed, so expansion went ahead.
2. **Task 2: Hardening**: RED `8f9f3a4c` (test), GREEN `a43913aa` (feat)
3. **Task 3: Chat log surfaces summary**: RED `068c3158` (test), GREEN `840b33ca` (feat)

**Plan metadata:** the FE repo commit of this SUMMARY (docs(05-01)).

## TDD Gate Compliance

- **Task 2 RED:** `node --test --test-reporter=tap test/a2ui-surfaces.test.js test/a2ui-stream.test.js` exited 1 with 16 tests, 9 passing and 7 failing. The classifier returned `RED_EVIDENCE_OK` for the target "60 contracts are capped at 50 rows with a Showing footnote". Semantic assessment: the target ran and failed on the row-count assertion (60 !== 50) because no row cap existed yet. The other failures were assertion failures for the unimplemented LIMITS, validateA2uiMessages, projectToolResult/renderFromProjection and cache-hit replay. There were no load or syntax errors, because the tests use namespace imports. Nine cases (envelope variants, empty input, ordering, no-24-hex, distinct ids, throwing builder) already passed on the tracer code. They are behavior specs that pin the tracer.
- **Task 2 GREEN:** 16 of 16 pass, plus readable-entity-references (60 of 60 combined).
- **Task 3 RED:** `node --test --test-reporter=tap test/a2ui-chatlog.test.js` exited 1 with 5 tests, all failing. The classifier returned `RED_EVIDENCE_OK` for the target "buildChatLogPayload keeps a summary-only surfaces list, capped at 20". Semantic assessment: `payload.surfaces` was undefined, and the other cases failed on assertions for the missing summarizeSurface, surfaceSink and surfaceCount.
- **Task 3 GREEN:** a2ui-chatlog plus security-controls plus both a2ui files give 42 of 42.
- No REFACTOR commits were needed.

## Files Created/Modified
- `src/integration/toolResultEnvelopes.js`: `extractText` and `dateOnly` moved here verbatim, plus `parseContractListEnvelope`
- `src/integration/a2uiSurfaces.js`: v1.0 pin comment, constants, LIMITS, contract-list builder, registry, `projectToolResult`, `renderFromProjection`, `buildToolSurface`, `validateA2uiMessages`, `summarizeSurface`
- `src/integration/chatService.js`: imports, `surfaceProjectionCache`, the a2ui emission on fresh results and cache hits, the `surfaceSink` 8th param, and `surfaces` passed to the logger. Formatter now calls the shared parser.
- `src/integration/chatLogger.js`: `surfaces` param, JSDoc, summary-only mapping, `surfaceCount` metadata
- `test/a2ui-surfaces.test.js`, `test/a2ui-stream.test.js`, `test/a2ui-chatlog.test.js`, `test/fixtures/a2ui/contract-list.golden.sse`

## Decisions Made
See key-decisions in the frontmatter. In short: the projection carries `available` for the footnote, the kind is derived from the surfaceId prefix, a shared `writeSurface` helper handles both emit sites, and pnpm frozen install was used.

## Deviations from Plan

None that change behavior. Two small implementation choices go beyond the literal plan text:
- The projection has an extra `available` field next to `{rows, total, page, limit}`. Without it, the "N" in "Showing K of N" (contracts with an _id) would be lost once rows are capped and a cached projection is replayed.
- `executeTools` has a small `writeSurface` closure so the Task 3 `surfaceSink` push happens at both emit sites without duplicated code.

**Total deviations:** 0 auto-fixed. **Impact:** none.

## Issues Encountered
- A pre-existing `contract-attachments.test.js` FormData failure on origin/mcp makes `npm test` exit 1. It is out of scope and logged in `deferred-items.md`. Task 3's verify condition "npm test non-zero exit" therefore cannot be met literally. The pass count meets the acceptance criterion: 474 baseline plus 21 new equals 495.

## Threat model mitigations
- T-05-01: values come only from `parseContractListEnvelope` over the raw result. The golden test pins the output.
- T-05-02: rows use an explicit field allowlist. A test asserts there is no 24-hex id in serialized surfaces.
- T-05-03: LIMITS plus the 300-component cap in the validator.
- T-05-05: the chat log is summary-only, capped at 20. Tests assert "Waterfall Rider" is absent from the payload and the console metadata.
- T-05-SC: no new packages; the frozen lockfile install changed no manifest.

## User Setup Required
None. No external service configuration is required.

## Next Phase Readiness
- 05-02 (FE tracer) can consume `test/fixtures/a2ui/contract-list.golden.sse` byte-for-byte from `feat/a2ui-surfaces`.
- 05-03 (ChatLog on `dev`) should implement the `surfaces` item contract `{tool, surfaceId, kind, componentTypes, rowCount}`.
- 05-04, 05-06 and 05-08 reuse this worktree and branch. They add `confirm` and `dashboard` prefixes to `SURFACE_ID_PREFIX` (which `summarizeSurface` inverts) and their builders to `SURFACE_BUILDERS`.

## Self-Check: PASSED

- All 6 created backend files exist in the worktree.
- All 5 backend commits (815462b0, 8f9f3a4c, a43913aa, 068c3158, 840b33ca) are ancestors of `feat/a2ui-surfaces` HEAD.
- Main backend checkout still on `dev`.

---
*Phase: 05-a2ui-generative-ui-in-ai-chat*
*Completed: 2026-12-07*
