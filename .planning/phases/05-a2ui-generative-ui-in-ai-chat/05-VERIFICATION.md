---
phase: 05-a2ui-generative-ui-in-ai-chat
verified: 2026-12-07T13:33:14Z
status: human_needed
score: 65/66 must-haves verified
covered_files:
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-01-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-01-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-02-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-02-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-03-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-03-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-04-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-04-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-05-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-05-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-06-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-06-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-07-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-07-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-08-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-08-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-09-PLAN.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-09-SUMMARY.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-REVIEW-FIX.md"
  - ".planning/phases/05-a2ui-generative-ui-in-ai-chat/05-REVIEW.md"
  - "src/App.tsx"
  - "src/components/layouts/AIChatWidget/__tests__/fixtures/confirm-card.golden.sse"
  - "src/components/layouts/AIChatWidget/__tests__/fixtures/contract-list.golden.sse"
  - "src/components/layouts/AIChatWidget/a2ui/A2uiSurface.tsx"
  - "src/components/layouts/AIChatWidget/a2ui/SurfaceErrorBoundary.tsx"
  - "src/components/layouts/AIChatWidget/a2ui/buildClientAction.ts"
  - "src/components/layouts/AIChatWidget/a2ui/catalog.tsx"
  - "src/components/layouts/AIChatWidget/a2ui/resolvePointer.ts"
  - "src/components/layouts/AIChatWidget/a2ui/surfaceStore.ts"
  - "src/components/layouts/AIChatWidget/components/MessageContainer.tsx"
  - "src/components/layouts/AIChatWidget/index.tsx"
  - "src/lib/chatUserAction.ts"
  - "src/lib/parseMcpStream.ts"
covered_digest: "v3:sha256:f5089e802e8f76211e5f64d15aba1f098a885dcbecc95af7879dde299a5cff32"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "UAT 1 - Contract table. Run the mcp worktree chat service with OPENROUTER_API_KEY, point the FE chat origin at it, sign in as a contract manager with AI chat enabled, ask 'show my contracts'."
    expected: "A contracts table card appears under the markdown answer; titles, numbers, statuses, vendors, values and terms match the Contracts page (ROADMAP SC1)."
    why_human: "Needs a live OpenRouter model, a signed-in user and real upstream data; automated tests use the golden fixture only."
  - test: "UAT 2 - Confirm/Cancel. Ask the assistant to perform a gated write on a test record (for example approve a test invoice). Click Cancel, then repeat and click Confirm."
    expected: "A 'Confirm: ...' card shows readable path/query/body values (or 'Applies to 1 <kind>.' for id-only targets, WR-01) with Confirm/Cancel. Cancel: 'Cancelled. Nothing was changed.', badge Cancelled, record unchanged. Confirm: 'Done: ...' once, record changed exactly once, buttons stay disabled (ROADMAP SC2)."
    why_human: "Real model must issue the gated write; real upstream must apply it exactly once."
  - test: "UAT 3 - Expiry and typed yes. Leave a fresh confirm card more than 5 minutes, then click Confirm if still enabled. Separately, type 'yes' to a fresh confirmation."
    expected: "Buttons are disabled, or the server answers 'This confirmation has expired or was already used.' and nothing runs. Typed 'yes' still runs the write."
    why_human: "Real-time TTL behaviour against a live server and model."
  - test: "UAT 4 - Dashboards. Ask 'show the invoice status dashboard' and 'show the portfolio cards'."
    expected: "Dashboard cards appear; the invoice-status card has a bar chart and a table; every number matches the dashboard page and the assistant's text (GENUI-02)."
    why_human: "Builder is tested on FE Playwright-mock bodies (A-02 use-mocks); live API shapes need confirmation."
  - test: "UAT 5 - Markdown fallback and ChatLog. Ask 'what can you do?'; then after a surface turn inspect the ChatLog entry on the deployed dev API (05-03 deployed)."
    expected: "Markdown answers render with no surface and no console errors. The ChatLog row has a `surfaces` summary [{tool, surfaceId, kind, componentTypes, rowCount}] with no table rows (ROADMAP SC3, SC5)."
    why_human: "Needs deployed dev API + mcp end to end; DTO/model tested only in isolation."
  - test: "CR-01 live check. Trigger a button-confirmed write whose upstream fails without an HTTP error (an MCP tool returning isError:true, or a REST endpoint answering 200 with success:false)."
    expected: "The card shows 'Failed. Nothing was changed. You can try again.', buttons re-enable, the reply is the fixed failure text, and a retry can still run. Also confirm no real REST write that SUCCEEDS returns success:false (which would now be misreported as failed)."
    why_human: "isToolFailure is unit-tested with synthetic results; real upstream response shapes must be confirmed (05-REVIEW-FIX.md note)."
  - test: "Visual look of surfaces in the 420px chat bubble (light and dark mode): contract table, confirm card, dashboard chart."
    expected: "Readable padding/width, no overflow breaking the bubble, badge and buttons legible."
    why_human: "Visual; UI-SPEC skipped by user decision (ui.safety-gate override, deferred-items.md)."
  - test: "Accept or fix the pre-existing mcp `npm test` failure (contract-attachments.test.js 'postFileUpload is sent as multipart/form-data...', Node 22 undici FormData)."
    expected: "Human decides that 05-09 truth 'full mcp npm test passes' is satisfied by 569/570 with the single failure pre-existing on origin/mcp 43e0a947 in an unchanged test file exercising unchanged code; record an override if accepted."
    why_human: "Literal truth wording is not met; the deviation is out of phase scope and needs an explicit human acceptance."
  - test: "Review the 5 judgment-tier prohibitions (unverified-prohibition, human review recommended): 05-01 no 24-hex ids in surfaces; 05-03 no row data in ChatLog; 05-06 never claim Done/Cancelled falsely; 05-07 never send confirm/cancel except from a direct click; 05-08 no dashboard number/label absent from the model's tool text."
    expected: "Each holds. Non-authoritative verifier verdict: all 5 hold in code and each is exercised by a named passing test (see report)."
    why_human: "Prohibitions are descriptor-less (no verification: test field); the verifier's judgment is non-authoritative per ADR-550 D4."
---

# Phase 5: A2UI Generative UI in AI Chat Verification Report

**Phase Goal:** Let the AI chat show structured, interactive views (tables, dashboards, confirm cards) instead of markdown only, using Google's A2UI declarative format. The backend `mcp` service builds each surface deterministically from tool results, and the FE renders it from a trusted shadcn catalog. Button clicks go back to the server as `userAction`, and write confirmations go through the existing server write gate.
**Verified:** 2026-12-07T13:33:14Z
**Status:** human_needed
**Re-verification:** No, initial verification

Code verified in three working copies (read-only):

| Copy | Path | Branch | HEAD | Base |
|------|------|--------|------|------|
| FE | `swifter/.claude/worktrees/epic-heyrovsky-350ae9` | feat/epic-heyrovsky-350ae9 | b979e675f | c753a28f8 |
| mcp | `swifter-backend-mcp-a2ui` | feat/a2ui-surfaces | 95b9a631 (clean) | origin/mcp 43e0a947 |
| dev | `swifter-backend-dev-chatlog` | feat/chatlog-surfaces | ab82bd0c (clean) | origin/dev 8d103565 |
| main backend | `swifter-backend` | dev (untouched) | - | - |

The `covered_digest` fingerprint covers only FE-repo files; the fingerprint tool cannot hash files outside this repo root. The backend files are pinned by the HEADs above (mcp src diff: a2uiSurfaces.js, chatLogger.js, chatRouter.js, chatService.js, toolResultEnvelopes.js, writeGate.js; dev diff: ChatLog.model.ts, mongoose.gen.ts, chatLog.dto.ts, chatLog.surfaces.test.ts, package.json).

## Goal Achievement

### Observable Truths: ROADMAP Success Criteria (contract)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC1 | A contract-list question renders an A2UI table in the chat, and every value matches the tool's raw API result (no model-authored numbers) | VERIFIED | mcp `chatService.executeTools` writes `event: a2ui` from `buildToolSurface(toolName, rawResult, ...)` after `tool_result`; `contractListSurfaceRow` uses an allowlist over `parseContractListEnvelope(rawResult)`, the same parser as `formatContractListResponse`. Golden test builds from the raw MCP payload and matches `contract-list.golden.sse` byte for byte. The FE test pushes the same bytes (fixtures identical, CRLF-normalized diff exit 0) through the real `parseMcpStream` into the real `AIChatWidget` and asserts every cell. Live data check is UAT 1. |
| SC2 | Blocked write shows Confirm/Cancel; Confirm runs exactly the pending action by fingerprint, no client args; Cancel, expired or replayed fingerprint executes nothing | VERIFIED | `createWriteGate` stores `params` (token stripped) and `source`; the error carries `fingerprint/shownParams/expiresAt`; the catch branch emits `buildWriteConfirmSurface` whose buttons carry `{fingerprint}` only. `parseUserAction` reads only name, surfaceId and a 32-hex fingerprint. `runPendingAction` claims through `store.take(userKey, ...)`, re-hashes stored params, and runs the stored tool with the current token. `store.cancel` deletes. Tests pass: replay, cross-user, expiry, unknown fingerprint, 400 on malformed input, "client-supplied tool name and arguments are ignored", cancel then confirm, cancel then typed yes, first consumer wins, and the CR-01 isError case. Live check is UAT 2/3. |
| SC3 | Markdown answers still render; missing, unknown or malformed surface falls back to text and doesn't crash the widget | VERIFIED | `parseMcpStream` ignores a2ui payloads without an array `messages` and caps them at 262144 chars. The reducer drops bad messages with `console.warn` and never throws. `SurfaceErrorBoundary` wraps each surface in `MessageContainer`. Tests pass: "malformed a2ui payloads are ignored", "keeps the markdown when a surface renderer throws", "keeps the markdown when the surface root is an unknown type". |
| SC4 | Only catalog components render; unknown types dropped and logged, never eval'd or injected as HTML | VERIFIED | `renderNode` checks `hasOwn(CATALOG, component.component)` and otherwise warns "[a2ui] dropped unknown component type". Components pick props explicitly and render strings as React text children. A grep for `dangerouslySetInnerHTML\|innerHTML\|eval(\|new Function` in the a2ui sources, parseMcpStream and chatUserAction returns no hits. Tests pass: "drops an unknown component type...", "renders markup in a string as literal text", "ignores hostile extra keys". |
| SC5 | Surfaces recorded in the chat log; BE builders and FE renderer have automated tests | VERIFIED | mcp: `surfaceSink`, then `handleStreamingChat`, then `logChatInteraction({surfaces})`, then `buildChatLogPayload` (summary keys only, capped at 20). dev: the `CreateChatLogDTO.surfaces` zod schema strips unknown keys, and `ChatLogService.logChat` spreads the DTO into `ChatLog.create`. The model sub-schema uses `_id:false`. Tests: mcp a2ui 95/95, dev 10/10, FE 361/361. |

### Observable Truths: Plan must_haves (61)

| Plan | Truths | Status | Evidence (key points) |
|------|--------|--------|-----------------------|
| 05-01 (BE contract list) | 9 | 9 VERIFIED | a2ui frame after tool_result; tool message equals `formatToolResult` (stream test); throwing builder emits nothing; `surfaceProjectionCache` replay with a fresh surfaceId; LIMITS 50/200/65536 with halving; surfaces summary to the logger; empty, no-`_id`, null and unparseable input give null; raw order kept, fixed columns; two calls give distinct ids. Named tests in a2ui-surfaces/stream/chatlog pass. |
| 05-02 (FE tracer) | 8 | 8 VERIFIED | Parser extracted verbatim plus the `a2ui` case (10 parser tests: content/tool/document_ready/[DONE]/bad JSON/body-less, split frame, oversize drop); surface under markdown in `data-testid="a2ui-surfaces"`; golden values; text-only rendering; reset dispatch in `clearMessages` plus a reducer "reset clears every surface" test; empty/no-markdown/arrival-order widget tests. |
| 05-03 (dev ChatLog) | 4 | 4 VERIFIED | DTO + model + mongoose.gen all declare `surfaces`; `test:chat-log-surfaces` 10/10 (strips rows, >20 rejected, long strings rejected, body without surfaces has no key, model validateSync). |
| 05-04 (write gate + card) | 6 | 6 VERIFIED | Stored params/source; byte-identical message test; `runPendingAction` matrix; failed execution restores the original expiry; card after tool_error with fingerprint-only context; first consumer wins in both directions. |
| 05-05 (fail-safe renderer) | 9 | 9 VERIFIED | Reducer handles all 4 ops with version/op/catalog checks; 8-type CATALOG with explicit props; unknown type dropped, siblings render; error boundary; cycle, depth-12 and missing-id guards; 300 components / 200 rows limits; duplicate surfaceId ignored; RFC 6901 `~1`/`~0` (resolvePointer tests). |
| 05-06 (userAction route) | 7 | 7 VERIFIED | Branch runs before any LLM call (after the token/messages/rate-limit checks); stored call via `defaultResolveSourceExecutor(pending.source)`; cancel; replay/cross-user/expiry/unknown give "expired"; malformed gives 400 `INVALID_USER_ACTION` before SSE headers; a2ui status + fixed content + done; logged as `aiModel: "user-action"` with an action_status summary; WR-02 `return await` in place. |
| 05-07 (FE interactive card) | 6 | 6 VERIFIED | Card renders values, badge and buttons; body is exactly `{userToken, stream:true, messages:[], userAction:{version, action:{name,surfaceId,sourceComponentId,timestamp,context:{fingerprint}}}}`; lock on click, re-enable on failed/reject; expiry plus a 30 s tick plus a re-check on click; reply in a new message with the status applied to the earlier card; D-10 non-write action becomes a chat turn without attachments (WR-05). WR-03 `assertEventStream` rejects 200 non-SSE. |
| 05-08 (dashboard builder) | 7 | 7 VERIFIED | `resolveSurfaceBuilder` predicate (checked: InvoiceStatus resolves, `*ByContractId` gives null); rows parsed from the `formatted` text with the duplicate hint stripped; chart only for flat 2-20 non-negative ints and only when every point matches a row; empty input gives null; no merging; hex rows dropped; cache replay plus portfolio_dashboard summary (19 dashboard tests pass). |
| 05-09 (cross-repo) | 5 | 4 VERIFIED, 1 UNCERTAIN | Fixtures identical (re-run, CRLF-normalized diff, both pairs). FE package.json/pnpm-lock unchanged since c753a28f8; mcp manifests/locks unchanged since 43e0a947; dev lockfiles unchanged (package.json adds only the test script). No raw-HTML/eval path. `parseUserAction` reads no tool/args. Main checkout on `dev`. **UNCERTAIN:** "full mcp `npm test` passes": re-run gives 569/570. The single failure (`contract-attachments.test.js` multipart, Node v22.23.3 undici) is pre-existing on 43e0a947, and the test file and `contractManagerClient` are unchanged by the phase. Needs a human acceptance or an override. |

**Score:** 65/66 truths verified (0 present-but-behavior-unverified, 1 uncertain routed to human)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| mcp `src/integration/a2uiSurfaces.js` | Registry, contract-list, dashboard, confirm card, validator, limits, summary | VERIFIED | All 20 planned exports load (dynamic import check); 451 lines; used by chatService and chatRouter |
| mcp `src/integration/toolResultEnvelopes.js` | extractText, dateOnly, parseContractListEnvelope, isPortfolioDashboardTool | VERIFIED | All exports present; imported by chatService and a2uiSurfaces; local copies removed from chatService |
| mcp `src/integration/writeGate.js` | params/source, cancel, runPendingAction, isToolFailure | VERIFIED | Exports present; `store.take(` used; CR-01 check in both the button and typed-yes paths |
| mcp `src/integration/chatRouter.js` | userAction branch + handler + resolver + replies | VERIFIED | Exports present; wired in `createChatRouteHandler`; `source` and `store` passed to `createWriteGate` |
| mcp `src/integration/chatLogger.js` | surfaces summary | VERIFIED | Summary-only map, cap 20, `surfaceCount` metadata |
| mcp golden fixtures (contract-list, confirm-card) and 4 dashboard bodies | Shared wire bytes / inputs | VERIFIED | Present; identical to the FE copies |
| dev ChatLog.model.ts / chatLog.dto.ts / mongoose.gen.ts / chatLog.surfaces.test.ts | Additive `surfaces` field | VERIFIED | Present; DTO wired through ChatLogController, then `ChatLogService.logChat`, then `ChatLog.create({...input})` |
| FE `src/lib/parseMcpStream.ts`, `src/lib/chatUserAction.ts` | Parser with a2ui; userAction body + SSE assertion | VERIFIED | gsd verify.artifacts 05-02/05-07 pass; imported by App.tsx |
| FE `a2ui/surfaceStore.ts`, `resolvePointer.ts`, `catalog.tsx`, `A2uiSurface.tsx`, `SurfaceErrorBoundary.tsx`, `buildClientAction.ts` | Store, pointer, catalog, renderer, boundary, action builder | VERIFIED | gsd verify.artifacts 05-02/05-05/05-07: 11/11 pass |

(`gsd-tools verify.artifacts`/`verify.key-links` reject the absolute backend paths as outside the project root, so every backend artifact and link above was checked by hand: dynamic import of exports, grep, and diff.)

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| chatService.executeTools | a2uiSurfaces.buildToolSurface / renderFromProjection / buildWriteConfirmSurface | `writeSurface` writes `event: a2ui` (fresh, cache-hit, gate-blocked) | WIRED |
| chatService formatter + builder | toolResultEnvelopes.parseContractListEnvelope / isPortfolioDashboardTool | shared import | WIRED |
| chatService.handleStreamingChat | chatLogger.logChatInteraction | `surfaces` array passed as the 8th executeTools arg and to the logger | WIRED |
| chatRouter.handleUserActionRequest | writeGate.runPendingAction / store.cancel | direct calls | WIRED |
| chatRouter | a2uiSurfaces.buildActionStatusUpdate / humanizeToolName | status frame and reply | WIRED |
| chatRouter.createChatRouteHandler | createWriteGate | `source`, `store: pendingActionStore` | WIRED |
| dev chatLog.dto.ts | ChatLog.model.ts | controller parse, then service spread into `ChatLog.create` | WIRED |
| App.tsx | parseMcpStream | `onSurface` 5th arg in stream and userAction paths | WIRED |
| App.tsx | chatUserAction | `postUserAction` uses `buildUserActionRequestBody` + `assertEventStream` | WIRED |
| AIChatWidget/index.tsx | surfaceStore | `useReducer(surfaceStoreReducer)`; apply on stream and action; reset on clear | WIRED |
| MessageContainer | SurfaceErrorBoundary + A2uiSurface | each surface wrapped, `onAction` passed | WIRED |
| A2uiSurface | catalog CATALOG | own-key lookup; Button onClick goes to `ctx.onAction`, then `buildClientAction` | WIRED |
| mcp fixtures | FE fixtures | CRLF-normalized diff | WIRED (identical) |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| Contract-list surface rows | `dataModel.rows` | `parseContractListEnvelope(rawResult)` from the live tool executor | Yes | FLOWING |
| Dashboard rows / chart | `rows`, `series` | `formatted` text (model's own tool text) + raw payload, cross-checked | Yes | FLOWING |
| Confirm card values | `values` | `WriteConfirmationRequired.shownParams` from the gated call | Yes | FLOWING |
| FE `surfaces` prop | `surfacesByMessage[message.id]` | `parseMcpStream` `onSurface`, then reducer, then selector | Yes (widget tests drive the real parser) | FLOWING |
| ChatLog `surfaces` | summary items | `summarizeSurface(payload)` per emitted frame | Yes | FLOWING |

### Behavioral Spot-Checks (run by the verifier)

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| mcp a2ui suites | `node --test test/a2ui-*.test.js` | 95 tests, 95 pass | PASS |
| mcp full suite (once) | `npm test` | 570 tests, 569 pass, 1 fail (`postFileUpload ... multipart`, pre-existing) | PASS with known pre-existing exception |
| dev ChatLog | `npm run test:chat-log-surfaces` | 10/10 | PASS |
| FE phase Vitest (once) | `pnpm exec vitest run src/components/layouts/AIChatWidget src/lib/__tests__ src/App.test.tsx` | 33 files, 361/361 | PASS |
| FE typecheck | `pnpm exec tsc -p tsconfig.app.json --noEmit` | exit 0, no output | PASS |
| Builder registry | dynamic import, `resolveSurfaceBuilder` | InvoiceStatus resolves to portfolio_dashboard; `*ByContractId` and getVendors resolve to null | PASS |
| Wire fixtures | CRLF-normalized diff of both pairs | identical | PASS |
| No new packages / no raw HTML | git diff on manifests + grep | unchanged / no hits | PASS |

### Probe Execution

Step 7c: SKIPPED. There are no `scripts/*/tests/probe-*.sh` files and no plan declares a probe.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| GENUI-01 | 05-01, 05-02, 05-05, 05-09 | `a2ui` SSE event; FE attaches the surface to its assistant message and renders it under the markdown from a shadcn catalog only | SATISFIED | SC1/SC4 evidence; widget tests |
| GENUI-02 | 05-01, 05-08, 05-09 | Deterministic per-tool builder registry; model never writes surface JSON; contract list + portfolio dashboard | SATISFIED | `SURFACE_BUILDERS` + `resolveSurfaceBuilder`; builders take only raw/formatted tool output |
| GENUI-03 | 05-04, 05-06, 05-07, 05-09 | Blocked write shows a Confirm/Cancel card; Confirm sends a fingerprint-only userAction; server runs the stored call | SATISFIED | SC2 evidence |
| GENUI-04 | 05-02, 05-05, 05-07, 05-09 | Fail-safe: unknown dropped, malformed falls back to text, no raw HTML/script | SATISFIED | SC3/SC4 evidence |
| GENUI-05 | all plans | Surfaces logged in ChatLog; BE node --test + FE Vitest tests | SATISFIED | SC5 evidence |

No orphaned requirements: REQUIREMENTS.md maps only GENUI-01..05 to Phase 5, and every ID is claimed by at least one plan. The REQUIREMENTS.md checkboxes are still `[ ]`. Ticking them is the orchestrator's job.

### Prohibitions (judgment-tier, non-authoritative verdicts, flagged for human review)

| Plan | Prohibition | Verifier verdict | Evidence |
|------|-------------|------------------|----------|
| 05-01 | No raw 24-hex ObjectId in a surface | Holds (unverified-prohibition) | Row allowlist; dashboard drops hex metrics/values; confirm card hides pure-hex top-level params and masks embedded ids; test "surface JSON contains no 24-hex id" + "ObjectIds never reach a dashboard row" + "the card never contains the token, files or any 24-hex id" pass |
| 05-03 | No row data / field values in ChatLog | Holds (unverified-prohibition) | mcp summary-only mapping; zod strips; `_id:false` sub-schema; "strips row data" passes |
| 05-06 | Never claim Done/Cancelled falsely | Holds (unverified-prohibition) | "Done" only on `status: executed` (after the CR-01 `isToolFailure` check); "Cancelled" only when `store.cancel` returns true; "cancel after consume does not claim Cancelled" passes. See IN-01 below for an edge case that does not involve a false claim. |
| 05-07 | Confirm/cancel only from a direct click on an enabled button | Holds (unverified-prohibition) | `handleAction` is called only from ButtonView `onClick` (undefined when disabled); "mount and updates never send an action" passes |
| 05-08 | No dashboard figure absent from the model's tool text | Holds (unverified-prohibition) | Rows parsed from `formatted`; chart gated by `chartMatchesRows`; "every table value is a formatted line and every chart point is a table row" passes |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (all phase-modified files, 3 repos) | - | TBD/FIXME/XXX/TODO/HACK | none found | Debt-marker gate clean |
| `src/lib/parseMcpStream.ts` | 35 | ESLint `no-constant-condition` (`while (true)`) | Info | Moved verbatim from App.tsx; same error on the phase base. Decide before /gsd-ship |
| `src/components/layouts/AIChatWidget/a2ui/catalog.tsx` | 79-259 | 8 `react-refresh/only-export-components` warnings | Info | Fast-refresh only; no runtime effect |
| mcp `writeGate.js` | cancel/restore | IN-01: Cancel during an in-flight Confirm is lost if the write then fails (restore re-inserts) | Info | Later re-run still needs a new explicit confirm; reply text stays truthful. Not fixed (IN-* out of scope) |
| mcp `chatLogger.js` | 57-66 | IN-02: non-string `tool`/`surfaceId` maps to undefined; `componentTypes` not capped at 20 | Info | Latent contract drift; current builders cannot produce it |
| mcp `a2uiSurfaces.js` | 38 | IN-03: `String()` of an object-valued title/vendor gives "[object Object]" | Info | Cosmetic, upstream-shape dependent |
| FE `A2uiSurface.tsx` | 286-289 | IN-04: client clock skew disables buttons without a label change | Info | Server stays authoritative |
| FE `index.tsx` | handleSurfaceAction | IN-05: `isLoading` guard can be stale between two clicks in one tick | Info | Server handles it safely; UI loading state can be wrong |
| FE `App.tsx` | postUserAction | IN-06: duplicated fetch/error handling with postChat | Info | Maintainability |

There are no blockers. All six in-scope review findings (CR-01, WR-01 to WR-05) are present in code: `isToolFailure` in writeGate.js, `confirmCardDetails` in a2uiSurfaces.js, `return await handleUserActionRequest` in chatRouter.js, `assertEventStream` in chatUserAction.ts and App.tsx, the `Set` dedupe in `containerChildren`, and `includeAttachments: false` in index.tsx. Each has a passing test.

### Human Verification Required

1. **UAT 1, contract table:** live "show my contracts". The table appears under the markdown and its values match the Contracts page.
2. **UAT 2, Confirm/Cancel:** a gated write on a test record. Cancel leaves it unchanged. Confirm changes it exactly once, the card shows readable target info (WR-01) and the buttons stay disabled.
3. **UAT 3, expiry and typed yes:** after 5 minutes the card is inert or the server answers "expired" and nothing runs. A typed "yes" still works.
4. **UAT 4, dashboards:** the invoice-status card shows a chart and a table. All numbers match the dashboard page and the assistant's text.
5. **UAT 5, markdown fallback and ChatLog:** plain answers have no surface and no console errors. The ChatLog row has a `surfaces` summary and no rows.
6. **CR-01 live:** a button confirm on a write whose upstream fails with `isError:true` or `success:false` shows "Failed..." and can be retried. Also confirm that no successful real write returns `success:false`.
7. **Visual look:** contract table, confirm card and dashboard chart inside the chat bubble, in light and dark mode.
8. **Pre-existing mcp test failure:** accept the 569/570 result (a pre-existing Node 22 multipart test in unchanged code) or fix it. If you accept it, add this override:

```yaml
overrides:
  - must_have: "On the final code of all three working copies, the full mcp npm test, the dev test:chat-log-surfaces suite and the FE phase Vitest suites pass together"
    reason: "Only failure is test/contract-attachments.test.js 'postFileUpload is sent as multipart/form-data', pre-existing on origin/mcp 43e0a947 (Node 22 undici FormData); test file and contractManagerClient unchanged by Phase 5; all 95 a2ui tests pass"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```
9. **Prohibitions review:** confirm the five judgment-tier prohibitions in the table above. The verifier's verdicts are non-authoritative.

### Gaps Summary

No gaps were found. The code matches all 5 ROADMAP success criteria and every in-scope plan must-have across the three repos, as shown by the code read, the wiring checks and the verifier's own test runs: mcp a2ui 95/95, mcp full 569/570 with a pre-existing failure, dev 10/10, FE 361/361, tsc 0. The phase stays `human_needed` because:

- the live end-to-end behaviour (real OpenRouter model, real upstream writes, deployed ChatLog) and the visual look can only be checked by a person;
- the CR-01 failure classification needs to be confirmed against real upstream response shapes;
- the one pre-existing mcp test failure needs explicit acceptance;
- the five descriptor-less prohibitions are judgment-tier and need human sign-off.

---

_Verified: 2026-12-07T13:33:14Z_
_Verifier: Claude (gsd-verifier)_
