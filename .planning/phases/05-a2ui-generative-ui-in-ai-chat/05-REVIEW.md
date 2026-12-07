---
phase: 05-a2ui-generative-ui-in-ai-chat
reviewed: 2026-12-07T13:03:16Z
depth: standard
files_reviewed: 19
files_reviewed_list:
  - src/App.tsx
  - src/lib/parseMcpStream.ts
  - src/lib/chatUserAction.ts
  - src/components/layouts/AIChatWidget/index.tsx
  - src/components/layouts/AIChatWidget/components/MessageContainer.tsx
  - src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx
  - src/components/layouts/AIChatWidget/a2ui/SurfaceErrorBoundary.tsx
  - src/components/layouts/AIChatWidget/a2ui/buildClientAction.ts
  - src/components/layouts/AIChatWidget/a2ui/catalog.tsx
  - src/components/layouts/AIChatWidget/a2ui/resolvePointer.ts
  - src/components/layouts/AIChatWidget/a2ui/surfaceStore.ts
  - swifter-backend-mcp-a2ui/src/integration/a2uiSurfaces.js
  - swifter-backend-mcp-a2ui/src/integration/chatLogger.js
  - swifter-backend-mcp-a2ui/src/integration/chatRouter.js
  - swifter-backend-mcp-a2ui/src/integration/chatService.js
  - swifter-backend-mcp-a2ui/src/integration/toolResultEnvelopes.js
  - swifter-backend-mcp-a2ui/src/integration/writeGate.js
  - swifter-backend-dev-chatlog/src/dto/chatLog.dto.ts
  - swifter-backend-dev-chatlog/src/model/ChatLog.model.ts
findings:
  critical: 1
  warning: 5
  info: 6
  total: 12
status: issues_found
---

# Phase 05: Code Review Report

**Reviewed:** 2026-12-07T13:03:16Z
**Depth:** standard
**Files Reviewed:** 19 (three repos)
**Status:** issues_found

Diff ranges reviewed:
- FE `swifter` worktree: `c753a28f8..HEAD`
- MCP backend `swifter-backend-mcp-a2ui` (branch `feat/a2ui-surfaces`): `43e0a947..HEAD`
- Dev backend `swifter-backend-dev-chatlog` (branch `feat/chatlog-surfaces`): `origin/dev..HEAD`

## Summary

The core security guarantee of the write-confirmation path holds. I traced `parseUserAction`, `handleUserActionRequest`, `runPendingAction` and `PendingActionStore.take/cancel`:

- The request supplies only `name`, `surfaceId` and a 32-hex `fingerprint`.
- The tool name and arguments come only from the per-user store entry, and the fingerprint is recomputed against the stored params.
- `take()` removes the entry before it runs, so each entry is single-use. Entries expire with the TTL.
- `userKey` comes from `resolveSessionKey`, which uses the user id only when the signature is verified, so another user's fingerprint cannot be claimed.
- The token is re-injected from the current request. Client-supplied tool names and arguments are ignored by construction.

The FE renderer checks only own keys of `CATALOG`. It renders every string as a React text child and has no `dangerouslySetInnerHTML`, `eval` or prop spreading. Pointer resolution blocks `__proto__`, `constructor` and `prototype`. I found no XSS path.

The problems are in outcome reporting and robustness around that core:

- **CR-01:** The button path reports "Done" and consumes the approval for any write whose executor resolves instead of throwing, including MCP tool errors.
- **WR-01:** The confirm card often shows nothing that identifies the target record.
- **WR-02:** A missing `await` lets userAction errors escape the route's catch.
- **WR-03:** The FE leaves the card stuck disabled when the response is a 200 that is not SSE.
- **WR-04:** The render tree allows exponential fan-out through repeated sibling ids.
- **WR-05:** A non-write surface action silently sends the files waiting in the composer.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A button confirm reports success and spends the approval when the write failed without throwing

**File:** `swifter-backend-mcp-a2ui/src/integration/writeGate.js:375-379`, `swifter-backend-mcp-a2ui/src/integration/chatRouter.js:161-166`

**Issue:** `runPendingAction` treats any resolved value from `execute()` as success. It calls `pending.commit()` and returns `status: "executed"`. `handleUserActionRequest` then discards `outcome.result` and streams the fixed reply `Done: <action>.` with `/status = "confirmed"` and `/inert = true`.

Several executors do not throw when the write fails:

- The MCP executor (`createDefaultToolExecutor` -> `createMCPClient().callTool` in `utils.js:63-80`) throws only on HTTP non-2xx or a top-level JSON-RPC `error`. An MCP tool failure arrives as a successful JSON-RPC `result` carrying `isError: true` (standard MCP behaviour). Nothing in `src/` checks `isError` (grep returns no hits).
- These MCP-routed writes are affected: `confirmVendorSolicitation`, `declineVendorSolicitation` (vendor route, `mcpExecutor`), the procurement and evaluator write tools, and the unified route's MCP fallback.
- Any REST upstream that answers 200 with `{ success: false }` behaves the same way.

On the typed-"yes" path the model reads the error text and reports it. On the button path the user is told "Done" for a write that did not happen, and the approval is committed, so the "You can try again" restore never runs.

The code's own stated invariant (`USER_ACTION_REPLIES`, A-01: "nothing can claim an outcome that did not happen") is violated.

**Fix:** Classify the result before committing. Treat tool-level errors as failures:
```js
const result = await execute(toolName, params, prompt);
const payload = result?.result ?? result;
if (payload?.isError === true || payload?.success === false) {
  pending.restore();
  return { status: "failed", toolName, error: new Error("Tool reported an error") };
}
pending.commit();
return { status: "executed", toolName, result };
```
Add a test with an executor that resolves `{ result: { isError: true, content: [...] } }` and assert `status: "failed"`, the restore, and the "failed" reply.

## Warnings

### WR-01: The confirm card hides the record being changed, so the user confirms without seeing the target

**File:** `swifter-backend-mcp-a2ui/src/integration/a2uiSurfaces.js:268-281` (`confirmValueRows`), `:316`

**Issue:** The card shows only `shownParams.body` entries. Path, query and top-level params are dropped by design ("path params are ids and are never shown"). On top of that:

- Every 24-hex run inside a value is masked to `[id]`.
- Only the first 20 body fields are listed, with no note that more exist.
- Each value is cut to 200 characters.

The fingerprint and the executed call cover all params. So for flat-parameter tools such as `confirmVendorSolicitation({ solicitationId })`, `declineVendorSolicitation`, and `delete*ById` tools, the card reads "Confirm: Delete …" and "No field values to show." Nothing identifies which record will change.

The gate exists to stop prompt-steered writes. With this card, the only description of the target is the model's prose, which is the channel an injection controls. A one-click Confirm makes blind approval easy.

**Fix:**
- Show a human-readable identifier for the target: resolve the title or number server-side, or at least show the path-param names with masked ids.
- Show top-level non-`body` params as well.
- Add a "and N more fields" caption when the list is truncated.
- Consider listing which fields were hidden.

### WR-02: Errors from the userAction branch escape the route's try/catch (missing `await`)

**File:** `swifter-backend-mcp-a2ui/src/integration/chatRouter.js:712`

**Issue:** `return handleUserActionRequest({...})` sits inside the handler's `try`. Without `await`, a rejection from the async function is not caught by the local `catch` that sends the 500. Possible sources:

- `conversationStore.ensureTrailingMessage` / `addMessage`
- `resolveSessionKey`
- `res.flushHeaders`
- a future status that `buildActionStatusUpdate` does not know, which throws

Express 4 does not handle rejected handler promises. The repo has no `unhandledRejection` handler (grep finds none), and Node 15+ exits the process on an unhandled rejection. The client request would also hang.

**Fix:**
```js
return await handleUserActionRequest({ ... });
```

### WR-03: A 2xx response that is not SSE leaves an empty reply bubble and a permanently disabled confirm card

**File:** `src/App.tsx` (`handleUserAction` / `postUserAction`), `src/lib/parseMcpStream.ts:25-48`, `src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx:71-74`

**Issue:** `routeAuthorization` rejects with HTTP **200** JSON, for example `{ code: "AI_UNAVAILABLE" }` when `isAi` is off or no route is available. `response.ok` is true, and `response.body` always exists in browsers, so the JSON fallback branch never runs. The JSON line has no `event:` or `data:` prefix, and it stays in `buffer` without a trailing newline, so no callback fires.

`onUserAction` then resolves without error:
- The reply bubble stays empty.
- `pendingModel === model` never changes because no `updateDataModel` arrives and nothing rejected.
- Both buttons stay disabled until remount, with no message to the user.

**Fix:** In `postUserAction`, reject when the `Content-Type` is not `text/event-stream`, and surface `code` from a JSON body. Alternatively, have `handleSurfaceAction` track whether any content or surface update arrived and throw when none did, so the existing catch re-enables the card and shows `ACTION_ERROR_MESSAGE`.

### WR-04: Repeated sibling ids defeat the "renders at most once" guard and allow exponential render fan-out

**File:** `src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx:15-29, 96-99`; `catalog.tsx:53-58, 91-94`

**Issue:** `renderNode` only checks `tree.get(id) === parent`. If a container lists the same child twice (`children: ["a","a",…]`, up to `MAX_CHILDREN = 50`), every occurrence passes the check, and each rendered copy renders its own repeated children.

With nested Columns, each repeating one child 50 times, render count grows as 50^depth. `MAX_RENDER_DEPTH = 12` permits about 50^11 nodes from a 12-component surface, which freezes the tab. `MAX_COMPONENTS` does not bound this.

The comment at lines 15-17 ("each id renders at most once") is false, and no test covers duplicate siblings. The surfaces are server-built today, but this file explicitly treats surface data as untrusted, and the guard does not do what it claims.

**Fix:** De-duplicate in `containerChildren` (`[...new Set(ids)]`), or keep a rendered-id set per render pass and skip ids already emitted. Add a test with `children: ["a","a"]` that expects one render.

### WR-05: A non-write surface action sends the user's waiting composer attachments

**File:** `src/components/layouts/AIChatWidget/index.tsx:561-571` (calls `handleSendMessage(text)`), `:404-406`

**Issue:** The D-10 path calls `handleSendMessage(action.userMessage)`. That function always copies `attachedFiles` into the request and clears them, even when `overrideText` is given. If the user has files attached in the composer and clicks a surface action button, those files are uploaded and sent with the action's text, which the user did not ask for.

The path is latent: no backend builder emits a non-write action yet. It is wired and documented, though.

**Fix:** Give `handleSendMessage` an options argument such as `{ includeAttachments: false }`, or a dedicated `sendText(text)` that does not touch `attachedFiles`, and use that from `handleSurfaceAction`.

## Info

### IN-01: A cancel during an in-flight confirm is lost when the write then fails

**File:** `swifter-backend-mcp-a2ui/src/integration/writeGate.js:160-180, 219-225`

**Issue:** If a Cancel (for example from a second tab) arrives while a Confirm holds the claim, `cancel()` finds nothing and replies "nothing to cancel". If the write then fails, `restore()` re-inserts the action, so a later typed "yes" or button click can still run it after the user asked to cancel.

**Fix:** Record a "cancelled" tombstone for in-flight claims that `restore()` respects.

### IN-02: The ChatLog summary emits `undefined` for required DTO fields

**File:** `swifter-backend-mcp-a2ui/src/integration/chatLogger.js:57-66` vs `swifter-backend-dev-chatlog/src/dto/chatLog.dto.ts:32-43`

**Issue:** `chatLogger` maps a non-string `tool` or `surfaceId` to `undefined`, which `JSON.stringify` drops. The DTO marks both as required `min(1)`, so a single malformed item makes `CreateChatLogDTO.parse` reject the whole log row. `componentTypes` is also not capped at the DTO's 20-item limit. Current builders cannot produce these values, so this is contract drift rather than a live bug.

**Fix:** Filter out items that lack `tool` or `surfaceId`, and cap `componentTypes` with `.slice(0, 20)` in `buildChatLogPayload`.

### IN-03: Surface rows stringify non-string fields as "[object Object]"

**File:** `swifter-backend-mcp-a2ui/src/integration/a2uiSurfaces.js:26-39`

**Issue:** `String(row[key])` turns object-valued `title`, `status` or `vendor.name` values into "[object Object]".

**Fix:** Keep the value only when `typeof value === "string"`; otherwise use "".

### IN-04: Client clock skew disables the confirm buttons without telling the user

**File:** `src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx:50-59`

**Issue:** When the local clock is ahead of the server's `expiresAt`, the buttons go inert while the badge still says "Awaiting confirmation". Nothing tells the user why the buttons are disabled.

**Fix:** When the card is `expired` client-side, show "No longer available" or a similar label. Alternatively, send the remaining TTL in milliseconds instead of an absolute time.

### IN-05: The `isLoading` guard is stale between rapid clicks on two cards

**File:** `src/components/layouts/AIChatWidget/index.tsx:574-582`

**Issue:** `isLoading` is read from the last render. Two clicks in the same tick both pass the guard and start two concurrent userAction streams. The first `finally` then clears `customIsLoading` while the second is still streaming. The server handles this safely, but the UI loading state is wrong.

**Fix:** Guard with a ref, for example `inFlightRef.current`, that is set synchronously before the `await`.

### IN-06: `postUserAction` duplicates the fetch and error handling in `postChat`

**File:** `src/App.tsx` (`postUserAction`)

**Issue:** Identical headers and error parsing are copied, so a future auth-header change has to be made twice.

**Fix:** Extract a `postChatBody(body)` helper used by both functions.

---

_Reviewed: 2026-12-07T13:03:16Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
