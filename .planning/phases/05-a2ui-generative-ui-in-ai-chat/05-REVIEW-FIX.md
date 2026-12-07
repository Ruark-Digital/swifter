---
phase: 05-a2ui-generative-ui-in-ai-chat
fixed_at: 2026-12-07T14:35:00Z
review_path: .planning/phases/05-a2ui-generative-ui-in-ai-chat/05-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 05: Code Review Fix Report

**Fixed at:** 2026-12-07T14:35:00Z
**Source review:** .planning/phases/05-a2ui-generative-ui-in-ai-chat/05-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6 (CR-01, WR-01 to WR-05; IN-* left alone)
- Fixed: 6
- Skipped: 0

**Where the work ran:**
- FE fixes were committed in the FE worktree `swifter/.claude/worktrees/epic-heyrovsky-350ae9` (branch `feat/epic-heyrovsky-350ae9`).
- MCP backend fixes were committed in `swifter-backend-mcp-a2ui` (branch `feat/a2ui-surfaces`).
- I did not create a nested `rf-*` worktree. The orchestrator named these two checkouts as the commit targets, and a nested worktree would have no `node_modules` for Vitest.
- `swifter-backend` was not touched and is still on `dev`.
- Nothing was pushed.
- No `.planning/` files were staged.

## Fixed Issues

### CR-01: A button confirm reports success and spends the approval when the write failed without throwing

**Repo:** swifter-backend-mcp-a2ui
**Files modified:** `src/integration/writeGate.js`, `test/a2ui-write-gate.test.js`, `test/a2ui-user-action.test.js`
**Commit:** 1a0e771d
**Status:** fixed: requires human verification (logic change)

**Applied fix:**
- A new exported helper, `isToolFailure(result)`, checks both `result` and `result.result` for `isError === true` or `success === false`.
- `runPendingAction` now restores the approval and returns `{ status: "failed", toolName, error }` in that case, so the card shows the "failed" reply instead of "Done".
- The typed-"yes" path in `createWriteGate` uses the same check to call `restore()` instead of `commit()`. It still returns the result to the model unchanged. This was a minimal, safe change, so it was applied.

**Tests (each failed before the fix):**
- `isToolFailure` unit cases.
- Button path: an MCP `isError` result and a `success:false` result both fail and keep the approval; a later retry runs.
- Typed-yes path: the approval is kept after a tool error.
- Route test: the reply is "failed" with `/inert` false, the tool error text is hidden, and a retry confirms.

**Note:** whether a given REST upstream uses `success:false` for real failures should be checked against live responses.

### WR-01: The confirm card hides the record being changed

**Repo:** swifter-backend-mcp-a2ui
**Files modified:** `src/integration/a2uiSurfaces.js`, `test/a2ui-confirm-card.test.js`
**Commit:** 5b6ab560
**Status:** fixed: requires human verification (UX/logic change)

**Applied fix:**
- New `confirmCardDetails(shownParams)`. `confirmValueRows` now wraps it.
- Readable top-level params (path and query) are listed first, then body values. `token` and `files` are never shown, and ids inside values are still masked to `[id]`.
- A top-level param whose whole value is a 24-hex id is not shown. It is recorded as a target kind instead (`solicitationId` becomes "solicitation", `id` becomes "record").
- When the table would be empty, the caption names the targets, for example "Applies to 1 solicitation." or "Applies to 1 contract, 1 rfi.", instead of "No field values to show.".
- When the 20-row cap cuts fields, a caption component `more` ("and N more fields not shown.") is added after the values.

**Golden fixture:** the golden confirm-card fixture bytes are unchanged, because its only top-level params are ids and it has 2 body fields.

**Tests:** existing tests that assumed readable path params are never shown were updated. New tests cover:
- path and query rows
- the id-only caption
- the no-params caption
- the truncation caption, including singular and plural wording

**Remaining limit:** the card still cannot show a readable title or number for an id-only target. That needs a server-side lookup, which is out of scope here.

### WR-02: Errors from the userAction branch escape the route's try/catch

**Repo:** swifter-backend-mcp-a2ui
**Files modified:** `src/integration/chatRouter.js`, `test/a2ui-user-action.test.js`
**Commit:** 95b9a631

**Applied fix:** changed the call to `return await handleUserActionRequest({...})`.

**Test:** a logger that throws on the user-action entry now gives a 500 `INTERNAL_ERROR` response, and the handler resolves. Before the fix, the handler promise rejected.

### WR-03: A 2xx response that is not SSE leaves an empty reply bubble and a disabled confirm card

**Repo:** swifter (FE)
**Files modified:** `src/lib/chatUserAction.ts`, `src/App.tsx`, `src/lib/__tests__/chatUserAction.test.ts`
**Commit:** cf78a5ce8

**Applied fix:**
- New `assertEventStream(response)` rejects any reply whose `Content-Type` is not `text/event-stream`. The error message includes the JSON body's `code`, for example `API Error: 200 - AI_UNAVAILABLE`.
- `postUserAction` returns through it. The rejection now reaches the widget's existing catch, which shows `ACTION_ERROR_MESSAGE` and re-enables the card (already covered by the widget test "a failed request shows an error reply and re-enables the card").

**Tests:**
- An SSE reply passes through.
- A 200 JSON reply rejects with `AI_UNAVAILABLE`.
- A non-JSON reply rejects with `UNEXPECTED_RESPONSE`.

### WR-04: Repeated sibling ids allow exponential render fan-out

**Repo:** swifter (FE)
**Files modified:** `src/components/layouts/AIChatWidget/a2ui/catalog.tsx`, `src/components/layouts/AIChatWidget/a2ui/__tests__/A2uiSurface.test.tsx`
**Commit:** d5c89720e

**Applied fix:** `containerChildren` removes repeated ids (`Array.from(new Set(...))`, ES2020-safe) after the `MAX_CHILDREN` cut. This dedupes both rendering and `childIds`.

**Tests:**
- `children: ["a","a","b","a"]` renders "a" once. This test failed before the fix.
- Six nested Columns, each listing its child 50 times, render 6 columns and 1 leaf. This test was not run against the old code, because 50^5 renders would hang the runner.

### WR-05: A non-write surface action sends the user's waiting composer attachments

**Repo:** swifter (FE)
**Files modified:** `src/components/layouts/AIChatWidget/index.tsx`, `src/components/layouts/AIChatWidget/__tests__/confirmCardWidget.test.tsx`
**Commit:** d80bcd139

**Applied fix:**
- `handleSendMessage(overrideText, { includeAttachments = true })`. With `false`, it sends only the text and does not clear `attachedFiles`.
- `handleSurfaceAction` passes `{ includeAttachments: false }` on the D-10 path.
- Typed sends and prompt chips behave as before.

**Test:** with `notes.txt` attached, an action click sends only its `userMessage`, with `attachments` undefined, and the file chip is still in the composer afterwards. This test failed before the fix.

## Verification

All gates ran in the checkouts named above, so they can be reproduced there.

- **MCP backend** (`swifter-backend-mcp-a2ui`): `node --test test/a2ui-*.test.js` gave 95 tests: 95 pass, 0 fail. The baseline before the fixes was 91.
- **FE** (`epic-heyrovsky-350ae9`): `pnpm vitest run src/components/layouts/AIChatWidget src/lib/__tests__` gave 32 files and 357 tests, all passing.
- **FE typecheck:** `npx tsc --noEmit -p tsconfig.app.json` exited 0.
- **Golden fixtures:** `test/fixtures/a2ui/*` in mcp and the FE `*.golden.sse` copies are byte-for-byte unchanged.

---

_Fixed: 2026-12-07T14:35:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
