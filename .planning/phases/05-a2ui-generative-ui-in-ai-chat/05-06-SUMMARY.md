---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 06
subsystem: api
tags: [a2ui, userAction, write-gate, security, sse, chat, node-test, mcp]

requires:
  - phase: 05-04
    provides: "runPendingAction, PendingActionStore.cancel, createWriteGate source option, buildActionStatusUpdate, humanizeToolName, CONFIRM_ACTIONS"
  - phase: 05-01
    provides: "summarizeSurface and the chat-log surfaces summary"
provides:
  - "userAction request path on every chat route: Confirm runs the stored call by fingerprint, Cancel clears it, no LLM call"
  - "handleUserActionRequest, defaultResolveSourceExecutor, USER_ACTION_REPLIES exports in chatRouter.js"
  - "createChatRouteHandler options resolveSourceExecutor and pendingActionStore"
  - "createWriteGate now receives the route source, so stored pending actions carry source (closes the 05-04 handoff gap)"
  - "SSE contract a2ui (status update) -> content (fixed reply) -> done { userAction: { name, status } } for 05-07"
affects: [05-07, 05-08, 05-09]

actuals:
  tokens: 8200
  tasks: 2
  commits: 3
plan_head_before: c433d7a5d08d798bd9ff308e8ff0b9d2a4cd2f2b
plan_head_after: 327d7920de504fef7faf3c5df4eb6a33b2101ee6

tech-stack:
  added: []
  patterns:
    - "Button-confirmed writes execute through the executor of pending.source (the route that created them), never the receiving route"
    - "Client-to-server A2UI action is parsed by an allow-list parser that returns only name, surfaceId and fingerprint"

key-files:
  created:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-user-action.test.js
  modified:
    - C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/chatRouter.js

key-decisions:
  - "USER_ACTION_REPLIES is an object whose confirmed entry is a function of the tool name (Done: <humanizeToolName>.); the other four entries are fixed strings (failed, confirmUnavailable, cancelled, cancelUnavailable)"
  - "A failed confirm whose executor cannot be resolved (unknown or missing stored source) logs errorMessage 'Pending action executor unavailable'; the action is restored by runPendingAction, so it fails closed"
  - "The '[Confirmed via button] ...' / '[Cancelled via button]' user entry is appended with Conversation.ensureTrailingMessage instead of addMessage, so a repeat of the same label later in a session is not swallowed by the content dedupe"
  - "Conversation entries and the log are written before the SSE frames, so a client that disconnects mid-stream still leaves the outcome recorded"
  - "A-06 kept as designed: cross-route execution through pending.source; fallback (require pending.source === source) not triggered"

patterns-established:
  - "Route-level security tests drive createChatRouteHandler with an injected PendingActionStore, clock, resolveSourceExecutor and streamingHandler, one isolated world per test"

requirements-completed: [GENUI-03, GENUI-05]

coverage:
  - id: D1
    description: "A Confirm click (userAction confirm_write) runs exactly the stored call once, with the caller's current token, through the originating route's executor, and streams a2ui status, a fixed reply and done without an LLM call"
    requirement: GENUI-03
    verification:
      - kind: integration
        ref: "test/a2ui-user-action.test.js#confirm runs the stored call once through the originating route's executor and streams a2ui, content, done"
        status: pass
      - kind: integration
        ref: "test/a2ui-user-action.test.js#source routing: an action created on /manager and confirmed on the unified route runs through the manager executor"
        status: pass
      - kind: integration
        ref: "test/a2ui-user-action.test.js#client-supplied tool name and arguments are ignored: the stored postApprove call runs"
        status: pass
    human_judgment: false
  - id: D2
    description: "Replay, another user's fingerprint, expiry, an unknown fingerprint and malformed bodies execute nothing (expired status or HTTP 400 INVALID_USER_ACTION)"
    requirement: GENUI-03
    verification:
      - kind: integration
        ref: "test/a2ui-user-action.test.js#replay / cross-user / expiry / unknown fingerprint / malformed userAction bodies (5 tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Cancel clears the pending action; cancel and typed yes race correctly in both orders; replies never misstate the outcome (cancel after consume does not say Cancelled; failures hide upstream text and keep the action for retry)"
    requirement: GENUI-03
    verification:
      - kind: integration
        ref: "test/a2ui-user-action.test.js#cancel clears a fresh pending action, streams cancelled and never executes"
        status: pass
      - kind: integration
        ref: "test/a2ui-user-action.test.js#cancel then confirm / cancel then typed yes / cancel after consume does not claim Cancelled / typed yes first, then the button / failure then retry (5 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Each userAction is logged with aiModel user-action, prompt '[userAction] <name> <tool>', an action_status surfaces summary and no bearer token, and the outcome is appended to the conversation"
    requirement: GENUI-05
    verification:
      - kind: integration
        ref: "test/a2ui-user-action.test.js#a confirm is logged as aiModel user-action with an action_status surfaces summary"
        status: pass
      - kind: integration
        ref: "test/a2ui-user-action.test.js#the user-action log entry never contains the bearer token"
        status: pass
      - kind: integration
        ref: "test/a2ui-user-action.test.js#the conversation records the button outcome so the next model turn knows it"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 06: Confirm-Card userAction Route Summary

**Every chat route now accepts a `userAction` body from the confirm card: Confirm runs exactly the stored pending call by fingerprint through the route that created it, Cancel clears it, and the reply is fixed server text streamed as a2ui status, content and done, with no LLM call and no tool name or arguments ever read from the client.**

## Performance

- **Duration:** about 25 min (context loading included; the ledger timestamp 2026-12-07T11:49:23Z was taken just before the RED test)
- **Completed:** 2026-12-07T11:54Z
- **Tasks:** 2 of 2
- **Files modified:** 2 (backend worktree)

## Accomplishments

- `chatRouter.js`:
  - `handleUserActionRequest` parses the body through an allow-list (`version === "1.0"`, name `confirm_write`/`cancel_write`, `surfaceId` `/^[A-Za-z0-9_-]{1,80}$/`, plain-object `context`, `fingerprint` `/^[0-9a-f]{32}$/`). Anything else gets HTTP 400. It then calls `runPendingAction` (confirm) or `store.cancel` (cancel). It records the outcome in the conversation and the chat log, then streams the three SSE frames.
  - `defaultResolveSourceExecutor(source, uploadedFiles, userToken)` finds the `chatRouteDefinitions` entry for the stored source and builds that route's attachment-aware executor. It throws on an unknown or missing source, so `runPendingAction` restores the action and returns `failed`.
  - `createChatRouteHandler` branches on `req.body?.userAction !== undefined` right after the rate limiter. The branch comes before uploads, history ingest and the model. The handler also passes `source` and `store: pendingActionStore` to `createWriteGate`. This closes the 05-04 handoff gap: stored actions now carry their source.
- `test/a2ui-user-action.test.js`: 18 route-level tests. Task 1 adds 4 behavior tests and Task 2 adds a 14-case adversarial matrix.

## userAction contract (for 05-07)

Request: `POST /chat/` (any chat route), JSON body:

```json
{ "userToken": "<jwt>", "stream": true, "messages": [],
  "userAction": { "version": "1.0", "action": {
    "name": "confirm_write" | "cancel_write",
    "surfaceId": "confirm-<uuid>",
    "sourceComponentId": "ok" | "no",
    "timestamp": "<ISO>",
    "context": { "fingerprint": "<32 lowercase hex>" } } } }
```

`messages` must be an array (an empty one is fine). The server reads only `action.name`, `action.surfaceId` and `action.context.fingerprint`. `sourceComponentId`, `timestamp` and any extra keys are ignored.

Validation failure: HTTP 400 `{"error":"Invalid user action","code":"INVALID_USER_ACTION"}`, sent as JSON with no SSE headers. The usual earlier checks still apply first: 400 `MISSING_TOKEN`, 400 `INVALID_MESSAGES`, 500 `MISSING_API_KEY` and 429 `RATE_LIMITED`.

Success is always SSE, whatever the `stream` flag says. The headers are `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform` and `Connection: keep-alive`. The frames come in this order:

1. `event: a2ui`, data `{"tool":"userAction","tool_call_id":null,"messages":[{version:"1.0",updateDataModel:{surfaceId,path:"/status",value:<status>}}, {.../statusLabel...}, {.../inert...}]}`
2. `event: content`, data `{"content":"<reply>"}`
3. `event: done`, data `{"finished":true,"toolsUsed":[<tool>] or [],"totalToolCalls":1 or 0,"agentTurns":0,"userAction":{"name":<name>,"status":<status>}}`

| Outcome | status | statusLabel / inert | reply |
|---|---|---|---|
| confirm ran | `confirmed` | Confirmed / true | `Done: <humanizeToolName(tool)>.` (e.g. `Done: Approve.`) |
| confirm failed (upstream error or executor unresolvable) | `failed` | Failed. Nothing was changed. You can try again. / false | `The action failed and nothing was changed. You can try again.` |
| confirm on expired / used / other user / unknown | `expired` | No longer available / true | `This confirmation has expired or was already used. Ask again to start over.` |
| cancel removed a pending action | `cancelled` | Cancelled / true | `Cancelled. Nothing was changed.` |
| cancel with nothing pending | `expired` | No longer available / true | `This action is no longer pending, so there was nothing to cancel.` |

`toolsUsed` is `[tool]` only for `confirmed` and `failed`. A `failed` card stays clickable (`inert: false`), and the pending action is kept for a retry until it expires.

## Task Commits

Backend worktree `C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui`, branch `feat/a2ui-surfaces`:

1. **Task 1: userAction branch, handleUserActionRequest, source-based executor resolution.** RED `da3f500f` (test), GREEN `91b157bb` (feat).
2. **Task 2: adversarial confirm/cancel matrix and typed-yes coexistence.** `327d7920` (test).

No refactor commits.

## TDD Gate Compliance

- **Task 1 RED:** `node --test --test-reporter=tap test/a2ui-user-action.test.js` exited 1 with 4 tests, 0 passing and 4 failing. The classifier returned `RED_EVIDENCE_OK` for the target "confirm runs the stored call once through the originating route's executor and streams a2ui, content, done" (record `05-06-RED-EVIDENCE-T1.json`). Semantic assessment: the target loaded and ran, then failed on its first planned assertion (`streamingCalls` expected 1, actual 2). With no userAction branch, the click went to the LLM streaming path. The other three tests failed on planned assertions (status, log count and history). There were no load errors, because the test uses a namespace import.
- **Task 1 GREEN:** 18 of 18 in a2ui-user-action and contract-attachments. The one known multipart failure was the only exception.
- **Task 2:** the 14 matrix tests passed against the Task 1 implementation the first time they ran. There was no RED for Task 2. The plan's action allows this ("if a case fails because of a real defect... fix minimally"), and none failed. To check that the matrix can catch regressions, I ran two mutations and reverted both:
  - Removing `source` from the `createWriteGate` call failed the Task 1 confirm test and "source routing".
  - Making cancel always report `cancelled` failed "cancel after consume does not claim Cancelled".

## Test Results

- `node --test test/a2ui-user-action.test.js`: 18 tests, 18 pass.
- Full `npm test` in the backend worktree: 539 tests, 538 pass, 1 fail. The only failure is the known pre-existing `test/contract-attachments.test.js` "postFileUpload is sent as multipart/form-data with one file part per attachment" (Node 22). The baseline was 520 pass / 1 fail, so the 18 new tests all pass with no regressions.
- That known failure makes `node --test` exit 1, so I ran the trailing smoke import (`constants`, `VENDOR_TOOLS`, `chatRouter`, `server-logic`) separately. It exited 0.

## Acceptance Criteria

- `grep -c "export async function handleUserActionRequest"` returns 1. PASS
- `grep -c "req.body?.userAction"` returns 2 (at least 1 required). PASS
- The `createWriteGate({` block shows `source,` and `store: pendingActionStore,`. PASS
- `body.(toolName|args|params|messages)` matches 0 times inside `handleUserActionRequest`. PASS
- contract-attachments gate and re-attach tests still pass. PASS
- At least 14 `test(` cases (18); a "cancel after consume" case asserts no "Cancelled"; a case asserts `postApprove` ran while the body carried `deleteContractsByContractId`. PASS

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] User conversation entry uses ensureTrailingMessage**
- **Found during:** Task 1
- **Issue:** `Conversation.addMessage` drops a message whose role and content already appear anywhere in the history. A second button confirm of the same tool in one session ("[Confirmed via button] Approve") would be silently dropped, so the next model turn would not see it.
- **Fix:** The user entry goes through `ensureTrailingMessage`, which is the existing helper for "this turn's user message must be at the tail". The assistant reply still uses `addMessage`, as planned.
- **Files modified:** src/integration/chatRouter.js
- **Commit:** 91b157bb

**2. [Plan detail] USER_ACTION_REPLIES shape**
- The plan lists five texts and one of them depends on the tool name. The export is `{ confirmed(toolName), failed, confirmUnavailable, cancelled, cancelUnavailable }`. The texts match the plan word for word.

**3. [Rule 2 - Robustness] Outcome is recorded before streaming**
- The conversation entries and the log call run before the SSE writes. A client that drops the connection after the write has run still leaves an audit entry (T-05-30).

**Total deviations:** 3 (1 bug fix, 1 shape detail, 1 ordering choice). **Impact:** none on the wire contract or the security guarantees.

## Issues Encountered

None. A-06's fallback condition was not triggered. All guarantees hold on the new path: per-user, single-use, expiry, separate request, no client tool or arguments, and the typed "yes" still works.

## Known Stubs

None. Pending actions created before this change (without `source`) resolve to "Unknown chat source", so a button confirm returns `failed` and the action is restored. A typed "yes" still runs them. These actions expire within 5 minutes of a deploy.

## Threat Flags

None beyond the plan's threat register. The `userAction` body is the planned new surface (T-05-25 to T-05-33), and every `mitigate` row is covered by a test in the matrix.

## Next Phase Readiness

- 05-07 (FE) can build `postUserAction` against the contract above. The confirm card's buttons already carry `{ fingerprint }` in `action.event.context`, and the FE adds `version`, `surfaceId`, `sourceComponentId` and `timestamp`.
- A status update targets a surface that lives in an earlier chat message, so the FE needs the surfaceId-keyed side map described in RESEARCH.

## Self-Check: PASSED

- FOUND: C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/test/a2ui-user-action.test.js
- FOUND: C:/Users/ADEOLA/Documents/GitHub/swifter-backend-mcp-a2ui/src/integration/chatRouter.js
- FOUND commits in feat/a2ui-surfaces: da3f500f, 91b157bb, 327d7920
- Measured: `git rev-list --count c433d7a5..HEAD` = 3

---
*Phase: 05-a2ui-generative-ui-in-ai-chat*
*Completed: 2026-12-07*
