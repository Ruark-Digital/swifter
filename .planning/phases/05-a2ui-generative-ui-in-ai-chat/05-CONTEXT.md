# Phase 5: A2UI Generative UI in AI Chat - Context

**Gathered:** 2026-12-07 (from the design discussion in the planning session)
**Status:** Ready for planning

<domain>
## Phase Boundary

The AI chat widget can render structured, interactive A2UI surfaces (tables, dashboards, confirm cards) in addition to markdown. The work spans two repos:

- **Backend:** `swifter-backend`, branch `mcp`. This is the OpenRouter chat service and the only place an LLM is called.
- **Frontend:** this repo, the AI chat widget.

Out of scope: a model-authored layout tool (`render_view`), any new LLM provider, and redesigning the chat transport.

</domain>

<decisions>
## Implementation Decisions

### Generation model
- **D-01:** The backend builds surfaces **deterministically in code from raw tool results**, through a builder registry keyed by tool name (new file `src/integration/a2uiSurfaces.js` on `mcp`). The LLM never writes A2UI JSON. Why: the system prompt's `GROUNDED_SPECIFICS_RULE` / `NEVER_FABRICATE_ON_FAILURE_RULE` show fabricated figures are a known risk, and code-built surfaces take every value from the API.
- **D-02:** The model still receives `formatToolResult(...)` text exactly as today. The surface is an addition to the text answer, not a replacement, so the narrative and the visual stay consistent and markdown stays the fallback.

### Transport
- **D-03:** Add a new named SSE event `event: a2ui`, carrying `{tool, tool_call_id, messages: [...A2UI messages]}`. It is emitted in the tool loop of `src/integration/chatService.js` (mcp branch, around line 1831), next to the existing `document_ready` branch, which already sends tool data to the client without going through the model. No other transport change.
- **D-04:** The FE handles `a2ui` in `parseMcpStream` (`src/App.tsx` around 178-247) and attaches the surface(s) to the current assistant message.

### Rendering (FE)
- **D-05:** Build a React renderer over a small **shadcn catalog**: Card, Text, Table, Button, Badge, Row/Column, and Chart (existing `src/components/ui/chart`). Only catalog components render. Unknown types are dropped with a console warning. Never use `dangerouslySetInnerHTML` or `eval`.
- **D-06:** Mount the surface under the markdown in `src/components/layouts/AIChatWidget/components/MessageContainer.tsx`. A malformed surface falls back to the text answer through an error boundary.
- **D-07:** Adopting an official/community React renderer is allowed **only if** research confirms it is maintained and works with the pinned spec version. Otherwise write a minimal in-house one.

### Write confirmation (security-critical)
- **D-08:** When `writeGate.js` blocks a write tool, the backend also sends an `a2ui` confirm card with the record, the values and Confirm/Cancel. The action context carries **only the pending-action fingerprint** (`fingerprintAction`).
- **D-09:** A new `userAction` request path in `chatRouter.js` looks up the action in `pendingActions` by fingerprint and runs **the stored call**. It never accepts tool name or arguments from the client. The existing guarantees still hold: per-user, single-use, expiring, and only a separate user HTTP request can approve. Cancel clears the pending action. The text "yes" path keeps working.
- **D-10:** Non-write actions (for example "open contract") become a normal user chat turn. They do not call tools directly.

### First slice and scope
- **D-11:** The first slice is the **contract list surface** (built from the same data as `formatContractListResponse`) plus the **write-gate confirm card**. This covers both directions: server to UI, and a user action back to the server. Next is the portfolio dashboard surface (from `formatDashboardResponse` data).
- **D-12:** Pin **A2UI v1.0** (current since 2026-11-06; v0.8 is deprecated) in both repos and record it in code comments and tests. v1.0 message names: `createSurface` / `updateComponents` / `updateDataModel` / `deleteSurface` (server to client), and `action` (client to server). Every message carries `"version": "1.0"`. Where this file says `userAction`, read the v1.0 `action` message. *(Corrected after research; see 05-RESEARCH.md.)*

### Observability and tests
- **D-13:** Add an optional surfaces/components field to `ChatLog` (`src/model/ChatLog.model.ts`, backend dev line, through the existing `/chat-log` POST that `chatLogger.js` calls). This is additive only.
- **D-14:** Backend builders get `node --test` tests beside `test/tool-call-roundtrip.test.js`. FE parser and renderer get Vitest tests.

### Claude's Discretion
- Exact catalog prop shapes, the file layout under `AIChatWidget/`, and the styling of the confirm card within shadcn conventions.
- Whether the surface state lives in the message object or a side map keyed by message id.

</decisions>

<specifics>
## Specific Ideas

- Confirm card: show the action ("Approve invoice INV-0042"), the exact values the gate recorded, primary Confirm and secondary Cancel. After a click it shows a disabled "Confirmed" or "Cancelled" state, and it stays inert after expiry.
- Tables follow `READABLE_REFERENCE_RULE`: never show raw Mongo ObjectIds. Use title, system code, name.

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Backend (read with `git -C ../../../../swifter-backend show origin/mcp:<path>`, since the working copy is on `dev`)
Path from this worktree: `C:\Users\ADEOLA\Documents\GitHub\swifter-backend`

- `src/integration/chatService.js`:
  - tool loop around 1760-1850 (the `tool_start`/`tool_result`/`document_ready` events)
  - `formatToolResult` and formatters around 973-1420
  - `formatContractListResponse` around 1286
  - `formatDashboardResponse` around 1222
  - `WRITE_CONFIRMATION_RULE` at line 55
- `src/integration/chatRouter.js`: SSE setup around 646-740, `/reset` at 786, route factory around 902
- `src/integration/writeGate.js`: `isWriteTool`, `isConfirmationMessage`, `fingerprintAction`, `PendingActionStore`, `createWriteGate`
- `src/integration/chatLogger.js`
- `test/tool-call-roundtrip.test.js` and `test/chat-hardening.test.js` show the test style
- `.planning/unified-chat-api/PLAN.md`: prior chat API plan on that branch

### Frontend
- `src/App.tsx`: `CHAT_URL` (22), `postChat` (145-175), `parseMcpStream` (178-247), `document_ready` handling (271-287), reset (294-300)
- `src/components/layouts/AIChatWidget/index.tsx`: widget, `activeTools` state
- `src/components/layouts/AIChatWidget/components/MessageContainer.tsx`: markdown rendering (296-302), message types (10-31)
- `src/components/ui/*`: shadcn primitives

### External
- A2UI spec and renderers: https://github.com/a2ui-project/a2ui (moved from google/A2UI) and https://a2ui.org. See 05-RESEARCH.md for the v1.0 message reference and the renderer decision (in-house, per D-07).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `document_ready` SSE branch: the existing pattern for sending tool data to the client without going through the model.
- `writeGate.js` `fingerprintAction`: an existing stable identity for a pending action, so the confirm button needs no new id scheme.
- shadcn `card`, `table`, `badge`, `button`, `chart`: the catalog targets.

### Established Patterns
- SSE uses named events written by hand with `res.write`. There is no SSE library.
- The FE widget is shown only when `user.isAi` is set.
- Backend tests use `node --test`. FE tests use Vitest (see quick task 260723-att).

### Integration Points
- Backend: `chatService.js` tool loop, `chatRouter.js` (new userAction handling), `writeGate.js` (lookup by fingerprint, cancel).
- FE: `parseMcpStream`, message model, `MessageContainer`, `postChat` (userAction payload).

</code_context>

<deferred>
## Deferred Ideas

- A `render_view` tool so the model can choose a layout (chart vs. table) without writing JSON.
- Surfaces for bid comparison, evaluator scores and vendor price breakdown, after the first slice proves the loop.
- Incremental `dataModelUpdate` streaming for large tables.

</deferred>
