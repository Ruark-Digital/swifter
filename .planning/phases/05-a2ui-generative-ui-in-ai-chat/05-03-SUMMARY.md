---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 03
subsystem: api
tags: [chatlog, mongoose, zod, a2ui, node-test, ts-node]

requires:
  - phase: 05-01
    provides: "mcp chatLogger now sends a `surfaces` summary array {tool, surfaceId, kind, componentTypes, rowCount}"
provides:
  - "ChatLog.surfaces optional sub-document array (chatLogSurfaceSchema, _id: false, default: undefined)"
  - "Regenerated mongoose.gen.ts types ChatLogSurface / ChatLogSurfaceDocument and ChatLog(Document).surfaces"
  - "CreateChatLogDTO.surfaces (zod, max 20 items, bounded strings, unknown keys stripped)"
  - "npm script test:chat-log-surfaces, chained into the aggregate `test`"
affects: [05-01, ship, chat-log analytics]

actuals:
  tokens: 2900
  tasks: 2
  commits: 3
plan_head_before: 8d103565da6d410aa2a236394f6ea14890b18701
plan_head_after: ab82bd0c1c17c6ed2da614a3a09a551e340827f8

tech-stack:
  added: []
  patterns:
    - "A DTO field reaches Mongo only if both the non-strict zod DTO and the mongoose schema declare it"
    - "Tests that must compile before the DTO declares a field parse into Record<string, unknown> so RED fails by assertion, not by a ts-node type error"

key-files:
  created:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-dev-chatlog/src/dto/chatLog.surfaces.test.ts
  modified:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-dev-chatlog/src/model/ChatLog.model.ts
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-dev-chatlog/src/interface/mongoose.gen.ts
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-dev-chatlog/src/dto/chatLog.dto.ts
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-dev-chatlog/package.json

key-decisions:
  - "mongoose.gen.ts was regenerated with `npm run gen-interface` (not hand-edited): the generator diff was confined to the ChatLog types (new ChatLogSurface / ChatLogSurfaceDocument plus one `surfaces` member on ChatLog and ChatLogDocument), with no drift in other models"
  - "`kind` stays a bounded string (max 50), not an enum, so a new mcp surface kind never 400s the log endpoint"
  - "Dependencies installed with `npm ci` (primary command worked; pnpm fallback not used); both lockfiles identical to origin/dev"

patterns-established:
  - "Backend dev-line work for this phase lives in worktree swifter-backend-dev-chatlog on feat/chatlog-surfaces (PR target: dev)"

requirements-completed: [GENUI-05]

coverage:
  - id: D1
    description: "ChatLog model persists an optional surfaces summary array without subdocument _ids; documents without surfaces carry no surfaces key"
    requirement: GENUI-05
    verification:
      - kind: unit
        ref: "src/dto/chatLog.surfaces.test.ts#model validates surfaces and stores them without _id"
        status: pass
      - kind: unit
        ref: "src/dto/chatLog.surfaces.test.ts#model leaves surfaces undefined when none are given"
        status: pass
      - kind: other
        ref: "npx --no-install tsc --noEmit -p tsconfig.json (0 errors, baseline 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "POST /chat-log DTO accepts the bounded surfaces summary, strips row data, rejects oversize input, and is unchanged for bodies without surfaces"
    requirement: GENUI-05
    verification:
      - kind: unit
        ref: "src/dto/chatLog.surfaces.test.ts#strips row data from a surfaces item"
        status: pass
      - kind: unit
        ref: "src/dto/chatLog.surfaces.test.ts#a valid surfaces item parses and is kept"
        status: pass
      - kind: unit
        ref: "src/dto/chatLog.surfaces.test.ts#rejects more than 20 surfaces (+ componentTypes, rowCount, tool-length cases)"
        status: pass
      - kind: unit
        ref: "src/dto/chatLog.surfaces.test.ts#a body without surfaces parses with no surfaces key"
        status: pass
    human_judgment: false
  - id: D3
    description: "End-to-end: an mcp chat turn that renders a surface produces a persisted ChatLog document carrying the summary (needs a deployed dev API + mcp branch)"
    requirement: GENUI-05
    verification: []
    human_judgment: true
    rationale: "Cross-service persistence against a real MongoDB is not exercised by unit tests (validateSync only, no DB connection)"

duration: 10min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 03: ChatLog surfaces field (main API, dev line) Summary

**Optional, bounded `surfaces` summary ({tool, surfaceId, kind, componentTypes, rowCount}) added to the ChatLog mongoose model, generated interface and zod CreateChatLogDTO, so the mcp service's A2UI surface summaries are persisted instead of silently stripped.**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-12-07T11:10:18Z
- **Completed:** 2026-12-07T11:20:00Z
- **Tasks:** 2/2
- **Files modified:** 5 (1 created, 4 modified)

## Worktree and branch

- Worktree: `C:/Users/ADEOLA/Documents/GitHub/swifter-backend-dev-chatlog`
- Branch: `feat/chatlog-surfaces`, created from `origin/dev` at `8d103565` (tracking origin/dev; not pushed)
- Main checkout `C:/Users/ADEOLA/Documents/GitHub/swifter-backend` still on `dev` with a clean tree; `swifter-backend-mcp-a2ui` not touched
- PR note for `/gsd-ship`: open `feat/chatlog-surfaces` against `dev`. Ship it before or together with the mcp `feat/a2ui-surfaces` branch; if mcp deploys first its `surfaces` field is silently stripped by the DTO (harmless).

## Accomplishments

- `ChatLog.model.ts`: `IChatLog.surfaces`, `chatLogSurfaceSchema` (`_id: false`), `surfaces: { type: [chatLogSurfaceSchema], default: undefined }`. No new index.
- `mongoose.gen.ts` regenerated: `ChatLogSurface`, `ChatLogSurfaceDocument`, `ChatLog.surfaces?`, `ChatLogDocument.surfaces?` (DocumentArray). Diff confined to ChatLog types.
- `chatLog.dto.ts`: `surfaces` zod array (max 20; tool <=200, surfaceId <=100, kind <=50, componentTypes <=20 x 50 chars default [], rowCount non-negative int). Outer object stays non-strict, so no other field changed.
- `chatLog.surfaces.test.ts`: 10 node:test cases (DTO keep/strip/limits/back-compat + model validateSync, no DB connection), registered as `test:chat-log-surfaces` and chained at the end of `test`.

## Task Commits

All in `swifter-backend-dev-chatlog` on `feat/chatlog-surfaces`:

1. **Task 1: surfaces field on ChatLog model + generated interface** - `e0aafeb7` (feat)
2. **Task 2 RED: failing DTO/model test + script registration** - `8d7380d6` (test)
3. **Task 2 GREEN: CreateChatLogDTO.surfaces** - `ab82bd0c` (feat)

No REFACTOR commit (nothing to clean up).

## TDD Gate Compliance (Task 2)

- **RED:** `node -r ts-node/register --test --test-reporter=tap src/dto/chatLog.surfaces.test.ts` exit 1; 10 tests, 3 pass, 7 fail. Target `strips row data from a surfaces item` failed on its assertion "surfaces should be kept" (the DTO dropped the undeclared field); the limit tests failed with "Missing expected exception". Classifier `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (reason `target_test_failed`). Record: `.planning/phases/05-a2ui-generative-ui-in-ai-chat/05-03-RED-EVIDENCE.json`.
- **Semantic assessment:** the target ran and failed on the planned assertion; there were no load, syntax or type errors (the test parses into `Record<string, unknown>` so it compiles before the DTO declares the field). The 3 passing tests are the back-compat case and the two model tests that Task 1 already satisfied.
- **GREEN:** `npm run test:chat-log-surfaces`: 10/10 pass, exit 0.

## Verification

| Check | Result |
|-------|--------|
| Task 1 verify 1 (tsc + ts-node installed, lockfiles unchanged) | PASS (exit 0) |
| Task 1 verify 2 (`tsc --version`; no tsc error line mentions ChatLog) | PASS |
| tsc error count, baseline vs final | **0 vs 0** (TypeScript 5.8.3) |
| `grep -c chatLogSurfaceSchema ChatLog.model.ts` | 2 |
| `grep -n surfaces mongoose.gen.ts` | lines 505, 576, 633 (ChatLog section) |
| `grep -c "surfaces: z" chatLog.dto.ts` | 1 |
| `grep -c test:chat-log-surfaces package.json` | 2 |
| `npm run test:chat-log-surfaces` | 10/10 pass |
| Lockfiles vs origin/dev | identical (`git diff --quiet origin/dev -- package-lock.json pnpm-lock.yaml`) |
| Main backend checkout | on `dev`, clean |

## Files Created/Modified

- `src/model/ChatLog.model.ts`: surfaces sub-schema and field
- `src/interface/mongoose.gen.ts`: regenerated ChatLog types
- `src/dto/chatLog.dto.ts`: bounded surfaces DTO field
- `src/dto/chatLog.surfaces.test.ts`: DTO + model validation tests (new)
- `package.json`: `test:chat-log-surfaces` script + aggregate chain

## Decisions Made

See key-decisions frontmatter. gen-interface path: **regenerated** (no generator drift, so the hand-edit fallback was not needed).

## Deviations from Plan

None. The plan ran as written. One small procedural detail: the `test:chat-log-surfaces` script was registered in the RED commit (together with the test file) so that RED could run through the planned script. The DTO change alone went into the GREEN commit.

## Issues Encountered

- **Aggregate `npm test` fails at its first suite, `test:auth`, and the cause is environmental.** The fresh worktree has no `.env`, so the env validator exits 1 on missing MONGODB, JWT_SECRET, AWS_* and other variables before any test runs. The `&&` chain stops there. This plan does not touch that suite, and the same failure happens on any checkout without a `.env`. It was not fixed (out of scope). The new suite passes when run on its own.
- Line endings: the repo uses `core.autocrlf=true` with CRLF working copies. Script-edited and generated files were normalized back to CRLF, so the committed diffs contain only the content changes.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

The API side of GENUI-05 is ready. `/gsd-ship` should open the `feat/chatlog-surfaces` -> `dev` PR before or together with the mcp PR. D3 (persistence across services on a deployed dev environment) needs human or UAT confirmation.

## Self-Check: PASSED

- FOUND: src/model/ChatLog.model.ts, src/interface/mongoose.gen.ts, src/dto/chatLog.dto.ts, src/dto/chatLog.surfaces.test.ts, package.json
- FOUND commits (ancestors of feat/chatlog-surfaces HEAD): e0aafeb7, 8d7380d6, ab82bd0c
