---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 07
subsystem: ui
tags: [a2ui, react, userAction, confirm-card, write-gate, sse, vitest, security]

requires:
  - phase: 05-05
    provides: "A2uiSurface({ surface, onAction? }), CatalogContext, catalog Button, surfaceStoreReducer (updateDataModel by surfaceId)"
  - phase: 05-06
    provides: "userAction request contract and SSE reply (a2ui status update -> content -> done)"
  - phase: 05-04
    provides: "confirm-card golden fixture (mcp test/fixtures/a2ui/confirm-card.golden.sse)"
provides:
  - "buildClientAction.ts: buildClientAction(surface, component, now?), type A2uiClientAction"
  - "A2uiSurface onAction?: (action: A2uiClientAction) => Promise<void> | void, with a pending lock, a 30 s expiry tick (EXPIRY_TICK_MS) and an on-click expiry re-check"
  - "CatalogContext.inert: every Button is disabled while pending, after expiry or with no handler"
  - "src/lib/chatUserAction.ts: WRITE_CONFIRM_ACTIONS, isWriteConfirmAction, buildUserActionRequestBody (context exactly { fingerprint })"
  - "App.tsx postUserAction + handleUserAction; onUserAction prop on AssistantWidget and AIChatWidget; onSurfaceAction on MessageContainer"
  - "FE golden fixture src/components/layouts/AIChatWidget/__tests__/fixtures/confirm-card.golden.sse, byte-identical to the mcp copy"
affects: [05-08, 05-09]

actuals:
  tokens: 10650
  tasks: 2
  commits: 4
plan_head_before: 8251ee49b69fdef92d4591fb76d3d4b262652517
plan_head_after: 168e82f5d19ed89e64efaac20f35bd1b24c5c6ed

tech-stack:
  added: []
  patterns:
    - "Click lock as derived state: the lock remembers the data model that was clicked, so any new data model (the server status update) unlocks without an effect"
    - "Stable memo-safe callback: latest handler kept in a ref (updated in useLayoutEffect) behind a dependency-free useCallback"

key-files:
  created:
    - src/components/layouts/AIChatWidget/a2ui/buildClientAction.ts
    - src/lib/chatUserAction.ts
    - src/components/layouts/AIChatWidget/__tests__/fixtures/confirm-card.golden.sse
    - src/components/layouts/AIChatWidget/a2ui/__tests__/confirmCard.test.tsx
    - src/lib/__tests__/chatUserAction.test.ts
    - src/components/layouts/AIChatWidget/__tests__/confirmCardWidget.test.tsx
  modified:
    - src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx
    - src/components/layouts/AIChatWidget/a2ui/catalog.tsx
    - src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx
    - src/components/layouts/AIChatWidget/components/MessageContainer.tsx
    - src/components/layouts/AIChatWidget/index.tsx
    - src/App.tsx

key-decisions:
  - "buildUserActionRequestBody sends context as exactly { fingerprint } (taken from action.context.fingerprint), not a copy of the whole resolved context, so the wire payload matches the 05-06 contract even if a card carried extra context keys"
  - "The pending lock is derived (pendingModel === surface.dataModel) instead of being reset in an effect; same behavior, no extra render, no setState-in-effect"
  - "onAction is invoked as new Promise(resolve => resolve(onAction(action))) so a synchronous throw also re-enables the card"
  - "A non-write (D-10) click while a reply is streaming throws, so its button re-enables instead of silently doing nothing"

patterns-established:
  - "Only the catalog Button onClick reaches A2uiSurface.handleAction, the sole caller of onAction; no effect or render path sends an action"
  - "userAction replies stream into a new assistant message; their a2ui status updates are dispatched under the reply id but the reducer keeps each surface's original messageId, so the earlier card updates in place"

requirements-completed: [GENUI-03, GENUI-04, GENUI-05]

coverage:
  - id: D1
    description: "Confirm/Cancel click builds exactly one v1.0 action (name, surfaceId, sourceComponentId, timestamp, context = { fingerprint }); buildClientAction resolves @path to primitives, drops objects and @call, adds userMessage only when a non-empty string"
    requirement: GENUI-03
    verification:
      - kind: unit
        ref: "src/components/layouts/AIChatWidget/a2ui/__tests__/confirmCard.test.tsx#clicking Confirm sends one fingerprint-only v1.0 action"
        status: pass
      - kind: unit
        ref: "src/components/layouts/AIChatWidget/a2ui/__tests__/confirmCard.test.tsx#buildClientAction (4 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Card lock and state: both buttons disabled right after a click, Confirmed keeps them disabled, failed re-enables, rejection re-enables, expired card and the 30 s tick disable, on-click expiry re-check, no onAction disables, mount/update/unmount never send"
    requirement: GENUI-03
    verification:
      - kind: unit
        ref: "src/components/layouts/AIChatWidget/a2ui/__tests__/confirmCard.test.tsx#confirm card (11 tests incl. 'mount and updates never send an action')"
        status: pass
    human_judgment: false
  - id: D3
    description: "userAction request body: exact top-level and action key sets, context exactly { fingerprint }, no toolName/args/params/userMessage in the JSON; isWriteConfirmAction"
    requirement: GENUI-03
    verification:
      - kind: unit
        ref: "src/lib/__tests__/chatUserAction.test.ts (5 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Widget: Confirm and Cancel stream the server's fixed reply into a new assistant message and the status update marks the earlier card Confirmed/Cancelled with disabled buttons; a failed request shows the error reply and re-enables the card; a second click while a reply streams is rejected"
    requirement: GENUI-03
    verification:
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/__tests__/confirmCardWidget.test.tsx#AIChatWidget confirm card userAction (4 tests)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Non-write surface actions (D-10) send their userMessage as a normal chat turn and never call onUserAction; without userMessage they only warn"
    requirement: GENUI-04
    verification:
      - kind: integration
        ref: "src/components/layouts/AIChatWidget/__tests__/confirmCardWidget.test.tsx#AIChatWidget non-write surface actions (D-10) (2 tests)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Existing renderer, reducer, parser, tracer widget and App tests unchanged in behavior"
    requirement: GENUI-05
    verification:
      - kind: integration
        ref: "pnpm exec vitest run src/components/layouts/AIChatWidget src/lib/__tests__ src/App.test.tsx (33 files, 355 tests)"
        status: pass
    human_judgment: false
  - id: D7
    description: "End-to-end against the real 05-06 backend in a browser (real fetch, token, SSE through the network, card look after Confirm in the 420px bubble)"
    requirement: GENUI-03
    verification: []
    human_judgment: true
    rationale: "Tests drive the widget with fake Responses through the real parser; no test runs the live backend or judges the card's look after a status change"

duration: 14min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 07: Interactive confirm card Summary

**A Confirm or Cancel click on the A2UI confirm card now builds one v1.0 action carrying only the server-issued fingerprint, locks the card, posts it as a `userAction` to the chat endpoint, streams the server's fixed reply into a new assistant message and applies the returned status update to the card in its earlier message. Expired cards, failed requests and clicks during a streaming reply are handled, and non-write buttons send their `userMessage` as an ordinary chat turn.**

## Performance

- **Duration:** about 14 min
- **Started:** 2026-12-07T11:56:33Z
- **Completed:** 2026-12-07T12:10:46Z
- **Tasks:** 2 (TDD, RED then GREEN each)
- **Files modified:** 12 source/test files (6 created, 6 modified) plus 2 RED evidence records

## Accomplishments
- `buildClientAction.ts`: returns null unless `action.event.name` is a non-empty string. Context values are literal primitives or `@path` bindings that resolve to primitives. Objects, `@call` and missing paths are dropped, and the `__proto__` key is skipped. `userMessage` is included only when it resolves to a non-empty string.
- `A2uiSurface.tsx`: `onAction?: (action: A2uiClientAction) => Promise<void> | void`. The lock remembers the clicked data model, so a server status update unlocks it and `/inert` then decides. A 30-second `setInterval` runs only while `expiresAt` is in the future and is cleared on expiry and on unmount. The click handler re-checks expiry with `Date.now()`. A rejected or throwing `onAction` re-enables the card. `inert = pending || expired || !onAction` goes to the catalog.
- `catalog.tsx`: `CatalogContext.inert`. A Button is disabled when `ctx.inert` is true or its own `disabled` binding resolves true. Its `onClick` exists only while it is enabled.
- `src/lib/chatUserAction.ts`: `buildUserActionRequestBody(token, action)` returns `{ userToken, stream: true, messages: [], userAction: { version: "1.0", action: { name, surfaceId, sourceComponentId, timestamp, context: { fingerprint } } } }`.
- `App.tsx`: `postUserAction` uses the same URL, headers and non-OK error handling as `postChat`. `handleUserAction` streams through `parseMcpStream`, and on failure it logs and rethrows `Failed to send action`. The handler is passed as `onUserAction` to `AssistantWidget`.
- `AIChatWidget/index.tsx`: `handleSurfaceAction` handles write confirms by appending an empty reply message, setting loading, streaming deltas into that message and dispatching a2ui payloads. On error it shows "Sorry, I couldn't complete that action. Please try again." and rethrows. Write actions are rejected while a reply is streaming or when `onUserAction` is missing. Other actions follow D-10. MessageContainer receives a stable `onSurfaceAction`, so its memo is not broken.
- The golden fixture was copied byte for byte from `swifter-backend-mcp-a2ui/test/fixtures/a2ui/confirm-card.golden.sse`. `cmp` on the committed blob reports it identical.

## Task Commits

1. **Task 1: Button clicks build a v1.0 action; pending, inert and expiry handling**: RED `1fd518e9d` (test), GREEN `ed8935820` (feat)
2. **Task 2: Post the userAction, stream the reply, apply the status update, route non-write actions**: RED `d0d66f540` (test), GREEN `168e82f5d` (feat)

**Plan metadata:** the docs(05-07) commit of this SUMMARY.

## TDD Gate Compliance

- **Task 1 RED:** `NO_COLOR=1 pnpm exec vitest run src/components/layouts/AIChatWidget/a2ui/__tests__/confirmCard.test.tsx -t "locks both buttons right after a click" --reporter=tap-flat` exited 1. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`); see `05-07-RED-EVIDENCE-T1.json`. Semantic assessment: the target ran and failed on its planned assertion (`expected false to be true`) because the Confirm button was still enabled after the click. There was no lock yet, and there was no load, syntax or fixture error. The unfiltered run had 11 assertion failures and 4 passes.
  - The first capture was classified `INVALID_RED (invalid_record)` because `toBeDisabled()` prints a multi-line element dump that breaks TAP. The target's two disabled checks were changed to equivalent scalar `.disabled` checks, and the evidence was re-captured. GREEN did not start before the valid record existed.
- **Task 2 RED:** `NO_COLOR=1 pnpm exec vitest run src/lib/__tests__/chatUserAction.test.ts -t "has exactly the userToken, stream, messages and userAction keys" --reporter=tap-flat` exited 1, and the classifier returned `RED_EVIDENCE_OK` (`target_test_failed`); see `05-07-RED-EVIDENCE-T2.json`. Semantic assessment: the target failed on its planned key-set assertion against the stub. The unfiltered run of both Task 2 files had 11 failures. The widget failures were query or assertion failures because nothing was wired yet. Two chatUserAction failures were TypeErrors from destructuring the stub's empty object, not load errors.
- Both RED commits carry signature-only stubs (`buildClientAction` returning null; `chatUserAction` returning `{}` and false) so the modules load. The GREEN commits replaced both.
- No REFACTOR commits.

## Verification

| Check | Result |
|-------|--------|
| Baseline before changes: `vitest run src/components/layouts/AIChatWidget src/lib/__tests__/parseMcpStream.test.ts src/App.test.tsx` | 6 files, 74 passed |
| Baseline `tsc -p tsconfig.app.json --noEmit` | 0 errors |
| Task 1 verify: `vitest run .../confirmCard.test.tsx .../A2uiSurface.test.tsx` | 2 files, 32 passed, no FAIL |
| Task 2 verify: `vitest run src/lib/__tests__/chatUserAction.test.ts src/components/layouts/AIChatWidget src/lib/__tests__/parseMcpStream.test.ts` (+ App.test.tsx) | 9 files, 100 passed, no FAIL |
| Task 2 tsc gate: `tsc --version` (5.9.3) and no error lines for App.tsx / chatUserAction / parseMcpStream / AIChatWidget | pass; tsc printed 0 lines overall |
| Plan verification: `vitest run src/components/layouts/AIChatWidget src/lib/__tests__ src/App.test.tsx` | 33 files, 355 passed |
| eslint on changed files | 0 errors; only the 8 existing `react-refresh/only-export-components` warnings in catalog.tsx from 05-05 |
| Greps: `export function buildClientAction` 1; `setInterval` 1; `clearInterval` 1; `buildUserActionRequestBody` in App.tsx 2; `onUserAction` in index.tsx 4; `onSurfaceAction` in MessageContainer.tsx 3 | all pass |
| Payload context exactly `{fingerprint}` | asserted by `JSON.stringify(context) === JSON.stringify({ fingerprint })` in chatUserAction.test.ts (extra context keys stripped) and in the widget Confirm test |
| Golden fixture vs mcp copy (`git show HEAD:... \| cmp - <mcp file>`) | identical |
| `git diff --stat 8251ee49b HEAD -- package.json pnpm-lock.yaml .planning/STATE.md .planning/ROADMAP.md` | empty |

## Files Created/Modified
- `src/components/layouts/AIChatWidget/a2ui/buildClientAction.ts`: v1.0 action builder and `A2uiClientAction`
- `src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx`: new `onAction` shape, pending lock, expiry tick, `EXPIRY_TICK_MS`
- `src/components/layouts/AIChatWidget/a2ui/catalog.tsx`: `CatalogContext.inert`, Button disable and click guard
- `src/lib/chatUserAction.ts`: request body builder and the write-confirm action names
- `src/App.tsx`: `postUserAction`, `handleUserAction`, `onUserAction` prop
- `src/components/layouts/AIChatWidget/index.tsx`: `onUserAction` prop, `handleSurfaceAction`, stable `onSurfaceAction`
- `src/components/layouts/AIChatWidget/components/MessageContainer.tsx`: `onSurfaceAction` prop passed as `onAction`
- `src/components/layouts/AIChatWidget/__tests__/fixtures/confirm-card.golden.sse`: shared golden frame
- `src/components/layouts/AIChatWidget/a2ui/__tests__/confirmCard.test.tsx`: 15 tests
- `src/lib/__tests__/chatUserAction.test.ts`: 5 tests
- `src/components/layouts/AIChatWidget/__tests__/confirmCardWidget.test.tsx`: 6 tests
- `src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx`: the confirm-shape test now passes `onAction`

## Decisions Made
See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Security] userAction context narrowed to exactly `{ fingerprint }`**
- **Found during:** Task 2
- **Issue:** The plan said to copy `context` into `userAction.action`. The orchestrator's 05-06 contract requires context to be only `{fingerprint}`. A card that carried extra context keys would have sent them.
- **Fix:** `buildUserActionRequestBody` sends `context: { fingerprint }` from `action.context.fingerprint`, or `{}` when it is not a string, in which case the server answers 400. A test with extra context keys asserts the serialized context is exactly `{"fingerprint":"..."}`.
- **Files modified:** src/lib/chatUserAction.ts, src/lib/__tests__/chatUserAction.test.ts
- **Committed in:** 168e82f5d (tests in d0d66f540)

**2. [Rule 3 - Blocking] 05-05 confirm-shape test updated to pass `onAction`**
- **Found during:** Task 1
- **Issue:** The plan requires buttons to be disabled without an `onAction` prop. The 05-05 test "renders the 05-04 confirm card shape" rendered without one and expected enabled buttons, so both acceptance items ("05-05 tests still pass" and "Without an onAction prop the buttons are disabled") could not hold together unchanged.
- **Fix:** That one render now passes `onAction={vi.fn()}`. Its assertions are unchanged.
- **Committed in:** ed8935820

**3. [Implementation choice] Derived pending lock instead of a reset effect**
- The plan said to reset `pending` in an effect when `surface.dataModel` changes identity. The lock instead stores the clicked data model and is `pendingModel === surface.dataModel`. Observable behavior is the same, and this avoids an extra render and setState in an effect. A rejection clears the lock only if it still points at the same model.

**4. [Rule 2 - Robustness] Synchronous throws and busy non-write clicks re-enable the card**
- `onAction` runs inside `new Promise(resolve => resolve(onAction(action)))`, so a synchronous throw is caught like a rejection. A D-10 click while a reply is streaming throws instead of being silently dropped by `handleSendMessage`'s loading guard, so the button re-enables.
- **Committed in:** ed8935820, 168e82f5d

**5. [Rule 3 - Blocking] Scalar RED target assertion and signature-only stubs**
- Same as 05-05: multi-line matcher output broke TAP, so the Task 1 target uses `.disabled === true`. The stubs exist only so the RED files load, and GREEN replaced them.
- **Committed in:** 1fd518e9d, d0d66f540

---

**Total deviations:** 4 auto-fixed (2 Rule 2, 2 Rule 3) plus 1 implementation choice. **Impact:** the wire payload is stricter than the plan's text and matches the 05-06 contract exactly. No scope creep and no new packages.

## Issues Encountered
- `git commit` prints `failed to delete .git/worktrees/...: Permission denied` for unrelated sibling worktrees during auto-prune. This is harmless; all four commits landed.
- With `core.autocrlf=true`, git warns that the LF fixture will be checked out as CRLF next time. The committed blob is LF and byte-identical to the mcp copy. Tests normalize `\r\n` before parsing.

## Observations (not changed)
- A D-10 button that sent its `userMessage` stays locked afterwards. Only a data-model change unlocks a surface, per the plan's design, and a chat turn changes nothing on that surface. This prevents double-sending, but if re-usable quick-reply buttons are wanted later, unlock when the promise resolves for non-write actions.
- A D-10 click goes through `handleSendMessage(text)`, which (like the existing suggested-prompt buttons) also sends and clears any files attached in the composer.

## Known Stubs
None. Both RED stubs were replaced in the GREEN commits.

## Threat model mitigations
- T-05-34: `handleAction` in A2uiSurface is the only caller of `onAction`, and only the enabled Button's `onClick` reaches it. "mount and updates never send an action" covers render, re-render with a status update, ten minutes of ticks and unmount.
- T-05-35: The body builder copies five named fields, and context is exactly `{fingerprint}`. Tests assert the exact key sets and the absence of `toolName`/`args`/`params`/`userMessage`.
- T-05-36: The local lock disables both buttons on click, and the widget rejects a write action while a reply is streaming (tested). The server's single-use take stays authoritative.
- T-05-37: Buttons are disabled after `expiresAt` through the 30 s tick and the on-click re-check. The server TTL is authoritative.
- T-05-38: Accepted. The transport and token handling are the same as `postChat`.
- T-05-SC: No installs. package.json and pnpm-lock.yaml are unchanged.

## User Setup Required
None. No external service configuration is required.

## Next Phase Readiness
- 05-09 can diff `src/components/layouts/AIChatWidget/__tests__/fixtures/confirm-card.golden.sse` against the mcp fixture (identical now).
- A live run against the 05-06 backend in a browser is still open (coverage D7, human judgment).

## Self-Check: PASSED

- All 6 created files exist on disk.
- Commits 1fd518e9d, ed8935820, d0d66f540 and 168e82f5d are ancestors of HEAD on feat/epic-heyrovsky-350ae9.
- `git rev-list --count 8251ee49b..HEAD` = 4 (before this SUMMARY commit).

---
*Phase: 05-a2ui-generative-ui-in-ai-chat*
*Completed: 2026-12-07*
