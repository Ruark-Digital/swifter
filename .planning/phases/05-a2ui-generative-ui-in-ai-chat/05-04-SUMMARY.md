---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 04
subsystem: api
tags: [a2ui, write-gate, security, sse, chat, node-test, mcp]

requires:
  - phase: 05-01
    provides: "a2uiSurfaces.js registry (SURFACE_ID_PREFIX, validateA2uiMessages, LIMITS, summarizeSurface), executeTools writeSurface helper + surfaceSink"
provides:
  - "Pending write actions store token-stripped `params` and route `source` (D-09)"
  - "WriteConfirmationRequired exposes fingerprint / toolName / shownParams / expiresAt; message text unchanged"
  - "PendingActionStore.add() returns expiresAt; PendingActionStore.cancel(userKey, fingerprint) -> boolean"
  - "runPendingAction({ store, userKey, fingerprint, requestId, userToken, resolveExecutor, prompt, onEvent }) -> { status: invalid|unavailable|executed|failed }"
  - "createWriteGate({ ..., source }) option"
  - "a2uiSurfaces: CONFIRM_ACTIONS, ACTION_STATUS_LABELS, humanizeToolName, confirmValueRows, buildWriteConfirmSurface, buildActionStatusUpdate; summary kind write_confirm"
  - "executeTools emits a confirm-card `event: a2ui` after `tool_error` for a gate-blocked write"
  - "Golden fixture test/fixtures/a2ui/confirm-card.golden.sse for the FE (05-07)"
affects: [05-06, 05-07, 05-08]

actuals:
  tokens: 9200
  tasks: 2
  commits: 4
plan_head_before: 840b33caad863cb8211af022e12c77dfff28dae7
plan_head_after: c433d7a5d08d798bd9ff308e8ff0b9d2a4cd2f2b

tech-stack:
  added: []
  patterns:
    - "Button-confirmed writes claim through PendingActionStore.take(); tool name and params come only from the store"
    - "Confirm card status changes are per-key updateDataModel messages (/status, /statusLabel, /inert)"

key-files:
  created:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-write-gate.test.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-confirm-card.test.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/fixtures/a2ui/confirm-card.golden.sse
  modified:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/writeGate.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/a2uiSurfaces.js
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/chatService.js

key-decisions:
  - "runPendingAction treats a missing-params (legacy) entry and a params/fingerprint mismatch the same way: restore() and return unavailable, zero executions"
  - "A throwing or non-function resolveExecutor result restores the action and returns failed (it is a server-side fault, so the approval survives)"
  - "24-hex id masking applies to every card value, scalars included, not only object/array JSON, so the card can never carry a raw id"
  - "buildActionStatusUpdate throws on an unknown status (only server code calls it)"
  - "chatRouter is not yet passing `source` to createWriteGate; that wiring belongs to 05-06 with the userAction route"

patterns-established:
  - "Security tests assert the full guarantee set on the new path: per-user, single-use, expiry, different-request, malformed fingerprint, restore-on-failure, first-consumer-wins"

requirements-completed: [GENUI-03, GENUI-05]

coverage:
  - id: D1
    description: "Blocked writes store the exact token-stripped call and source; the error exposes card fields with a byte-identical message"
    requirement: GENUI-03
    verification:
      - kind: unit
        ref: "test/a2ui-write-gate.test.js#a blocked write stores the token-stripped params and source, and the error exposes the card fields"
        status: pass
      - kind: unit
        ref: "test/a2ui-write-gate.test.js#the WriteConfirmationRequired message is byte-identical to the pre-change template"
        status: pass
    human_judgment: false
  - id: D2
    description: "runPendingAction runs only the stored call, once, for the owning user, in a later request, before expiry; cancel and first-consumer-wins hold across button and typed yes"
    requirement: GENUI-03
    verification:
      - kind: unit
        ref: "test/a2ui-write-gate.test.js (14 tests)"
        status: pass
      - kind: unit
        ref: "test/security-controls.test.js, test/contract-write-hardening.test.js, test/vendor-deliverable-responder.test.js (unchanged, typed yes path)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Confirm card matches the shared golden frame; buttons carry only the fingerprint; no token/files/24-hex ids; streamed after tool_error and summarized as write_confirm"
    requirement: GENUI-03
    verification:
      - kind: unit
        ref: "test/a2ui-confirm-card.test.js#golden: confirm card matches the shared wire fixture byte for byte"
        status: pass
      - kind: integration
        ref: "test/a2ui-confirm-card.test.js#executeTools streams a confirm card after the tool_error of a blocked write"
        status: pass
    human_judgment: false
  - id: D4
    description: "Confirm-card summary recorded in the ChatLog surfaces sink (kind write_confirm; status updates action_status)"
    requirement: GENUI-05
    verification:
      - kind: unit
        ref: "test/a2ui-confirm-card.test.js#summarizeSurface labels confirm cards and status updates"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 04: Write-Gate Confirm Card Summary

**The write gate now keeps the exact call it blocked and can run (or cancel) it later by fingerprint alone, and every blocked write in a streaming turn is followed by a Confirm/Cancel A2UI card whose buttons carry only that fingerprint.**

## Performance

- **Duration:** about 30 min
- **Completed:** 2026-12-07T11:29Z
- **Tasks:** 2 of 2
- **Files modified:** 6 (backend worktree)

## Accomplishments

- `writeGate.js`: pending actions store `params` (deep clone, token removed) and `source`; `add()` returns the expiry; new `cancel()`; new `runPendingAction()` that claims through `take()`, re-verifies the fingerprint against the stored params, resolves the executor by the stored `source`/`uploadedFiles`, runs the stored tool with the caller's current token (plus pinned server fields such as `responder`), and commits or restores. It has no parameter that could carry client tool arguments (T-05-13).
- `WriteConfirmationRequired(toolName, params, meta)` keeps its message expression and adds `toolName`, `shownParams`, `fingerprint`, `expiresAt` (ISO).
- `a2uiSurfaces.js`: confirm card builder matching the golden frame, value-row rules (body only, files/token/empty skipped, ids masked as `[id]`, 200-code-point truncation, max 20 rows), humanized labels, status-update builder, `write_confirm` summary kind.
- `chatService.js` `executeTools`: after the existing `tool_error`, a gate block writes the card through `writeSurface` (so it reaches the surface sink). The returned tool message and `recordToolError` are unchanged; a builder failure only warns.

## Confirm-card wire shape (for 05-06 / 05-07)

Card frame (golden, `test/fixtures/a2ui/confirm-card.golden.sse`, LF):

```
event: a2ui
data: {"tool":"<toolName>","tool_call_id":"<id>","messages":[{"version":"1.0","createSurface":{"surfaceId":"confirm-<uuid>","catalogId":"swiftpro.tech:chat/v1","components":[root Card(child body, title "Confirm: <label>"), body Column[vals,status,btns], vals Table(rows @/values, columns field/value) OR Text(variant caption, "No field values to show."), status Badge(text @/statusLabel, tone secondary), btns Row[ok,no], ok Button(child okT, variant primary, disabled @/inert, action.event {name "confirm_write", context {fingerprint}}), okT Text "Confirm", no Button(child noT, variant secondary, disabled @/inert, action.event {name "cancel_write", context {fingerprint}}), noT Text "Cancel"],"dataModel":{"values":[{field,value}...],"status":"pending","statusLabel":"Awaiting confirmation","inert":false,"expiresAt":"<ISO>"}}}]}
```

Status update (`buildActionStatusUpdate(surfaceId, status)`), three messages in order: `updateDataModel` `/status` = status, `/statusLabel` = label, `/inert` = boolean. `confirmed` "Confirmed" (inert true), `cancelled` "Cancelled" (true), `expired` "No longer available" (true), `failed` "Failed. Nothing was changed. You can try again." (false).

`runPendingAction` results: `{status:"invalid"}` (fingerprint not `/^[0-9a-f]{32}$/`), `{status:"unavailable"}` (missing, consumed, expired, other user, same request, legacy, mismatch), `{status:"executed", toolName, result}`, `{status:"failed", toolName, error?}`.

## Task Commits

Backend worktree `C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui`, branch `feat/a2ui-surfaces`:

1. **Task 1: stored call, cancel(), runPendingAction()**: RED `ee70ebdc` (test), GREEN `1eb685a6` (feat)
2. **Task 2: confirm card build and stream**: RED `e044c180` (test + golden fixture), GREEN `c433d7a5` (feat)

No refactor commits were needed.

## TDD Gate Compliance

- **Task 1 RED:** `node --test --test-reporter=tap test/a2ui-write-gate.test.js` exited 1 with 14 tests, 1 passing and 13 failing. The classifier returned `RED_EVIDENCE_OK` for the target "a blocked write stores the token-stripped params and source, and the error exposes the card fields" (record `05-04-RED-EVIDENCE-T1.json`). Semantic assessment: the target ran and failed on the deepEqual of `stored.params` (undefined), because `store.add` did not keep params. The other failures were assertions or TypeErrors for the missing `add()` return value, `cancel()` and `runPendingAction`. There were no load errors (namespace import). The message-equality test passed as a pin of the unchanged template.
- **Task 1 GREEN:** 56/56 across a2ui-write-gate, security-controls, contract-write-hardening and vendor-deliverable-responder.
- **Task 2 RED:** `node --test --test-reporter=tap test/a2ui-confirm-card.test.js` exited 1 with 11 tests, 1 passing and 10 failing. The classifier returned `RED_EVIDENCE_OK` for the target "executeTools streams a confirm card after the tool_error of a blocked write" (record `05-04-RED-EVIDENCE-T2.json`). Semantic assessment: the target failed on the planned assertion ("a2ui written after tool_error", expected true, actual false). The other failures were for missing exports. The plain-error case passed as a behavior pin.
- **Task 2 GREEN:** 24/24 across a2ui-confirm-card and a2ui-surfaces.

## Test Results

- Full `npm test` in the backend worktree: 521 tests, 520 pass, 1 fail. The only failure is the known pre-existing `test/contract-attachments.test.js` "postFileUpload is sent as multipart/form-data with one file part per attachment" (Node 22, also failing on untouched origin/mcp). Baseline was 495 pass / 1 fail; the 25 new tests all pass, with no regressions.
- Because that known failure makes `node --test` exit 1, the trailing smoke import in the npm script was run separately and exited 0.

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Security] Id masking also applies to scalar body values**
- **Found during:** Task 2
- **Issue:** The plan masks 24-hex ids only inside object/array JSON values. A scalar body field such as `vendorId: "6a91..."` would otherwise put a raw id on the card, which contradicts the "never contains any 24-hex id" behavior and T-05-17.
- **Fix:** `confirmValueRows` masks 24-hex substrings in every value before truncation. The test covers a scalar uppercase-hex id.
- **Files modified:** src/integration/a2uiSurfaces.js
- **Commit:** c433d7a5

**2. [Test design] The no-24-hex assertion excludes the fingerprint**
- The fingerprint is 32 hex characters by design and contains a 24-hex run, so the test removes the fingerprint string from the card JSON before asserting `/[0-9a-f]{24}/i` is absent. Every other part of the card is checked.

Otherwise the plan was executed as written.

## Known Stubs

None. `createWriteGate`'s `source` option is not yet passed by `chatRouter.js`. 05-06 does that wiring with the userAction route (RESEARCH step 1). Until then, stored actions have `source: undefined`, and nothing calls `runPendingAction` yet.

## Threat Flags

None. No new endpoint is added; the userAction route is 05-06.

## Self-Check: PASSED

- FOUND: test/a2ui-write-gate.test.js, test/a2ui-confirm-card.test.js, test/fixtures/a2ui/confirm-card.golden.sse (backend worktree)
- FOUND commits in feat/a2ui-surfaces: ee70ebdc, 1eb685a6, e044c180, c433d7a5
