# Phase 5: A2UI Generative UI in AI Chat - Research

**Researched:** 2026-12-07
**Domain:** Declarative agent UI (Google A2UI) over a hand-written SSE stream; Express/Node chat service (`swifter-backend@mcp`) + React 19/Vite/shadcn FE
**Confidence:** HIGH for the code integration points (read this session) and the A2UI wire format (read from the published JSON schemas). MEDIUM for the renderer recommendation (it is a judgement call).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** The backend builds surfaces **deterministically in code from raw tool results**, through a builder registry keyed by tool name (new file `src/integration/a2uiSurfaces.js` on `mcp`). The LLM never writes A2UI JSON.
- **D-02:** The model still receives `formatToolResult(...)` text exactly as today. The surface is added to the text answer and does not replace it.
- **D-03:** New named SSE event `event: a2ui` carrying `{tool, tool_call_id, messages: [...A2UI messages]}`, emitted in the tool loop of `chatService.js` next to `document_ready`. No other transport change.
- **D-04:** FE handles `a2ui` in `parseMcpStream` and attaches the surface(s) to the current assistant message.
- **D-05:** React renderer over a small **shadcn catalog**: Card, Text, Table, Button, Badge, Row/Column, Chart. Only catalog components render. Unknown types are dropped with a console warning. Never `dangerouslySetInnerHTML` or `eval`.
- **D-06:** Mount the surface under the markdown in `MessageContainer.tsx`. A malformed surface falls back to the text answer through an error boundary.
- **D-07:** An official or community React renderer may be adopted **only if** research confirms it is maintained and works with the pinned spec version. Otherwise write a minimal in-house one.
- **D-08:** When `writeGate.js` blocks a write tool, the backend also sends an `a2ui` confirm card. The action context carries **only the pending-action fingerprint**.
- **D-09:** New `userAction` request path in `chatRouter.js` looks up the action in `pendingActions` by fingerprint and runs **the stored call**. It never accepts tool name or arguments from the client. The existing guarantees still hold (per-user, single-use, expiring, separate user HTTP request). Cancel clears the pending action. The text "yes" path keeps working.
- **D-10:** Non-write actions become a normal user chat turn. They do not call tools directly.
- **D-11:** First slice = contract list surface + write-gate confirm card. Next = portfolio dashboard surface.
- **D-12:** Pin a single A2UI spec version in both repos and record it in code comments and tests.
- **D-13:** Optional surfaces/components field on `ChatLog` (backend dev line), sent through the existing `/chat-log` POST. Additive only.
- **D-14:** Backend builders get `node --test` tests. FE parser and renderer get Vitest tests.

### Claude's Discretion
- Exact catalog prop shapes, the file layout under `AIChatWidget/`, and the confirm card styling within shadcn conventions.
- Whether surface state lives in the message object or in a side map keyed by message id.

### Deferred Ideas (OUT OF SCOPE)
- A `render_view` tool so the model can pick a layout.
- Surfaces for bid comparison, evaluator scores and vendor price breakdown.
- Incremental `dataModelUpdate` streaming for large tables.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| GENUI-01 | `a2ui` SSE event; FE attaches each surface to its assistant message and renders it under the markdown, from a shadcn catalog only | Emission point (chatService.js:1829-1844), `parseMcpStream` switch (App.tsx:219), surface store + catalog design (FE Integration Map) |
| GENUI-02 | Deterministic per-tool builder registry; first builders = contract list + portfolio dashboard | Raw contract-list shape (chatService.js:1268-1304 + fixture in `test/readable-entity-references.test.js`); `project`/`render` builder split; dashboard builder reuses the formatter's flattener |
| GENUI-03 | Blocked write shows Confirm/Cancel; Confirm sends only the fingerprint; server runs the stored call | writeGate.js analysis: the store does **not** keep params today. Minimal API change listed in Write-Gate Confirm Design |
| GENUI-04 | Fail safe: unknown dropped, malformed falls back to text, no raw HTML/script | Renderer rules + limits in Pitfalls & Security |
| GENUI-05 | Surfaces logged in ChatLog; BE `node --test` + FE Vitest | ChatLog model/DTO on `origin/dev` (zod strips unknown keys); test harnesses to mirror |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- FE PRs MUST target `fix/phase2-bug-fixes`, never `master`/`main`/`dev`.
- Use GSD workflow (`/gsd-plan-phase` → `/gsd-execute-phase`).
- Think before coding, keep it simple, make surgical changes, define verifiable success criteria (§1-4). No speculative abstractions. Remove only orphans your own change creates.
- The backend working copy `C:\Users\ADEOLA\Documents\GitHub\swifter-backend` is on `dev`. Executors must NOT switch its branch. Use `git -C <repo> worktree add <dir> mcp` (and a separate one for `dev` ChatLog work).
- The `superdoc-swiftpro` CLAUDE.md in the additional working dirs does not apply to this phase.

## Summary

**Pin A2UI v1.0.** The spec's own `specification/versions.json` lists `v1.0` as `"status": "current"`, `v0.9.1`/`v0.9` as `"previous"`, and `v0.8` as `"deprecated"` [VERIFIED: raw.githubusercontent.com/a2ui-project/a2ui/main/specification/versions.json]. The message names in CONTEXT.md (`surfaceUpdate`, `dataModelUpdate`, `beginRendering`, `userAction`) are the **v0.8** names. The v0.8 schema's top-level keys are `['beginRendering', 'surfaceUpdate', 'dataModelUpdate', 'deleteSurface']` (server to client) and `['userAction', 'error']` (client to server) [VERIFIED: specification/v0_8/json/server_to_client.json, client_to_server.json]. v1.0 renames them to `createSurface` / `updateComponents` / `updateDataModel` / `deleteSurface` (agent to renderer) and `action` (renderer to agent), and every message carries `"version": "1.0"` [VERIFIED: specification/v1_0/json/agent_to_renderer.json, renderer_to_agent.json]. D-12 stays feasible. Only the names change. The repo moved from `google/A2UI` to `github.com/a2ui-project/a2ui` (Apache-2.0). v1.0 became "current" on 2026-11-06 (commit `docs: mark v1.0 as the current protocol version (#3999)`).

**Renderer: write it in-house (D-07).** An official React renderer exists and is maintained: `@a2ui/react@0.17.0`, Apache-2.0, published 2026-12-01, about 606k downloads a week, with v1.0 support from the package root [VERIFIED: npm registry; README "Renders A2UI v0.9, v0.9.1 and v1.0 surfaces"]. Adopting it is therefore *allowed*. It is still the wrong fit here, for five reasons:
1. None of our catalog maps onto it. The v1.0 basic catalog has no `Table`, `Badge` or `Chart` (its list is Text, Image, Icon, Video, AudioPlayer, Row, Column, List, Card, Tabs, Divider, Modal, Button, CheckBox, TextField, DateTimeInput, ChoicePicker, Slider). The basic components are Lit web components with their own CSS variables, not shadcn. We would write every component anyway.
2. It is a pre-1.0 package with heavy churn: 13 releases from 0.8.0 to 0.17.0 in 9 months, including `fix(web_core,react): isolate Lit from React entry points` on 2026-12-02.
3. `@a2ui/web_core` is 11.4 MB unpacked and pulls in `lit`, `@lit/context`, `zod`, `@preact/signals-core`, `markdown-it` and `validate-color`. Our renderer needs about 7 components and `@path` lookups.
4. Each custom React component renders inside a host custom element (`<a2ui-react-<name>>`, `display: contents`, portals). That is extra DOM and CSS-selector friction inside the chat bubble, and less predictable under jsdom/Vitest.
5. Its `Text` renders Markdown to HTML through an app-provided function, which reopens the HTML-injection surface that D-05 closes.

An in-house renderer that is **wire-compatible with v1.0** (same envelopes, adjacency list, `@path`, `action.event`) is about 250 lines and keeps a migration path to `@a2ui/react` open if the catalog ever grows.

**Biggest integration finding:** `PendingActionStore.add()` stores only `{toolName, requestId, uploadedFiles, serverAssignedBody}` and **not the call's params** (writeGate.js, `store.add` in `createWriteGate`). Today the "yes" path works only because the *model* re-issues the identical call and the fingerprint matches. To run "the stored call" (D-09), the store must also keep the token-stripped params and the route `source`. Add a `cancel()` method and a `runPendingAction()` helper. `take()` already provides the single-use, expiry, per-user and different-request guarantees, so the change does not weaken them.

**Primary recommendation:** Pin A2UI v1.0 with a custom catalog id `swiftpro.tech:chat/v1`. Build surfaces in `a2uiSurfaces.js` as `project(raw) → render(projection, ids)`. Emit them from `executeTools` after `tool_result`. Add `params`+`source` to pending actions and a `userAction` branch at the top of `createChatRouteHandler`. Render with an in-house pure reducer plus an explicit-prop catalog in the FE.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Surface JSON construction | Chat service (mcp, Node) | — | D-01. Values come from the raw tool result, never from the model |
| Surface transport | Chat service SSE (`res.write`) | FE `parseMcpStream` | D-03/D-04, existing named-event pattern |
| Rendering + safety limits | Browser (React) | — | Trusted catalog. Treats every string as text |
| Write authorization | Chat service `writeGate.js` | Upstream API (token) | Server-side gate is the hard control. Client sends only an opaque fingerprint |
| Expiry display | Browser (UX only) | Chat service (authoritative TTL) | The card greys out at `expiresAt`, but only the server decides |
| Surface logging | Chat service → main API `/chat-log` | Main API (dev line) DTO/model | D-13 |

## Standard Stack

### Core (no new runtime dependencies in either repo)
| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| A2UI protocol | **v1.0** (`"version": "1.0"`) | Wire format | Current per versions.json. v0.8 deprecated [VERIFIED] |
| React | ^19.1.0 (FE package.json) | Renderer | Existing |
| shadcn `card`, `table`, `badge`, `button`, `chart` | in-repo | Catalog targets | Exist at `@/components/ui/card` (exports `Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent`), `@/components/ui/table` (`Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, ...`), `@/components/ui/badge` (`Badge, badgeVariants`; variants `default/secondary/destructive/outline`), `@/components/ui/button` (`Button, buttonVariants`), `@/components/ui/chart` (`ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle`) [VERIFIED: read this session] |
| recharts | ^2.15.3 | Chart (dashboard slice) | Already a dependency |
| node:test + node:assert/strict | Node 22 | BE tests | Existing convention |
| Vitest | ^2.1.9, jsdom ^29, @testing-library/react ^16.3.2 | FE tests | Existing `vitest.config.ts` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| In-house renderer | `@a2ui/react@0.17.0` + `@a2ui/web_core` | Official and v1.0-capable, but Lit host elements, 11 MB core, fast 0.x churn, no Table/Badge/Chart. Revisit if the catalog grows past ~15 components or forms are needed |
| In-house renderer | `a2ui-react@0.5.0` (shadcn-based, community) | 25 downloads a week, last publish 2025-12-29, MIT. Too thin and stale. Rejected |
| Hand-written structural validator | `ajv` (draft 2020-12) against vendored v1.0 schemas | Full schema conformance needs our own `catalog.json` defining `anyComponent`. Optional devDependency later (Open Question 4) |

**Installation:** none for the first slice.

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| @a2ui/react | npm | created 2026-03-17, latest 0.17.0 on 2026-12-01 | ~606k/wk | github.com/a2ui-project/a2ui | SUS (`too-new`: latest version is days old) | **Not recommended** (not installed) |
| @a2ui/web_core | npm | created 2026-03-04 | ~2.08M/wk | github.com/a2ui-project/a2ui | SUS (`too-new`) | Not recommended (not installed) |
| a2ui-react | npm | 2025-12-27 | 25/wk | github.com/burka/a2ui-react-shadcn | SUS (`low-downloads`) | Rejected |
| ajv | npm | mature | ~569M/wk | github.com/ajv-validator/ajv | OK | Optional, devDependency only, only if Open Question 4 is accepted |

**Packages removed due to [SLOP]:** none. **Flagged [SUS]:** the three above. None is in the plan. If a later decision adopts `@a2ui/react`, the planner must add a `checkpoint:human-verify` first. No postinstall scripts on any of them.

## A2UI Message Reference (v1.0, pinned)

Sources: `specification/v1_0/json/agent_to_renderer.json`, `renderer_to_agent.json`, `common_types.json`, `test/cases/contact_form_example.jsonl` [VERIFIED: downloaded this session].

**Envelope rule:** each message is an object with `"version": "1.0"` and **exactly one** of `createSurface | updateComponents | updateDataModel | deleteSurface | callRendererFunction | agentFunctionResponse` (`additionalProperties: false`). We use only the first four.

| Message | Required | Notes |
|---------|----------|-------|
| `createSurface` | `surfaceId` | Optional `catalogId`, `sendDataModel`, `components`, `dataModel`, `metadata`. v1.0 allows the whole UI in this one message. "surfaceId MUST be globally unique for the renderer's lifetime". Creating an existing id without deleting it first is an error. |
| `updateComponents` | `surfaceId`, `components` (minItems 1) | Flat adjacency list. Exactly one component must have `"id": "root"` |
| `updateDataModel` | `surfaceId`, `value` | `path` is a JSON Pointer (default `/`). `value: null` deletes the key |
| `deleteSurface` | `surfaceId` | — |

**Component shape:** `{ "id": "<ComponentId>", "component": "<TypeName>", ...props }`. Optional envelope keys use the `@` prefix: `@catalogId`, `@accessibility`, `@metadata`, `@checks`. Children: `Row`/`Column`/`List` use `children: ["id1","id2"]` or a template `{ "componentId": "...", "path": "/items" }`. `Card` and `Button` use a single `child: "id"` [VERIFIED: contact_form_example.jsonl, e.g. `{"id": "root", "component": "Card", "child": "form_container"}`].

**Data binding:** `DynamicString` = string | `{"@path": "<JSON Pointer>"}` | `{"@call": ...}`. `DataBinding` = `{"@path": string}` with `additionalProperties: false` [VERIFIED: common_types.json]. We support literals and `@path`, and do **not** support `@call`. A renderer that does not implement functions should treat a `@call` value as unresolved and render nothing for that prop.

**Button action:** `"action": {"event": {"name": "<string>", "context": {<key>: DynamicValue}, "userMessage"?: DynamicString}}` [VERIFIED: common_types.json `$defs/Action`; example `"action": {"event": {"name": "submitContactForm", "context": {"formId": "contact_form_1", ...}}}`].

**Renderer → agent:** `{"version": "1.0", "action": {"name", "surfaceId", "sourceComponentId", "timestamp" (ISO 8601), "context" (resolved), "userMessage"?, "metadata"?}}`. `name, surfaceId, sourceComponentId, timestamp, context` are required. `error` codes: `VALIDATION_FAILED | UNALLOWED_PARENT | UNALLOWED_CHILD` [VERIFIED: renderer_to_agent.json].

**Catalog id:** the schema says to prefix it with a domain you own, e.g. `'mycompany.com:somecatalog'`. Use **`swiftpro.tech:chat/v1`** as the surface `catalogId` [CITED: agent_to_renderer.json `catalogId` description]. `Table` and `Badge` are not basic-catalog types, so we must not claim the basic catalog id.

### Our catalog (`swiftpro.tech:chat/v1`), explicit props only
| Type | Props | shadcn target |
|------|-------|---------------|
| `Column` / `Row` | `children: string[]`, `gap?: "sm"\|"md"` | `div` flex |
| `Card` | `child: string`, `title?: DynamicString` | `Card`/`CardHeader`/`CardTitle`/`CardContent` |
| `Text` | `text: DynamicString`, `variant?: "body"\|"caption"\|"title"` | `<p>`/`<span>`, **plain text** (deliberate deviation: no Markdown) |
| `Badge` | `text: DynamicString`, `tone?: "default"\|"secondary"\|"destructive"\|"outline"` | `Badge` |
| `Button` | `child: string` (a Text id), `variant?: "primary"\|"secondary"`, `action: {event:{name, context}}`, `disabled?: DynamicBoolean` | `Button` (`default`/`outline`) |
| `Table` | `columns: [{key, header, align?: "left"\|"right"}]`, `rows: {"@path": "/rows"}` (array of `{[key]: string}`), `caption?: DynamicString` | `Table*` |
| `Chart` (slice 2) | `kind: "bar"`, `series: {"@path"}`, `xKey`, `yKey`, `label` | `ChartContainer` + recharts |

### Example A: contract-list surface (one `a2ui` SSE event)
```json
{"tool":"getContracts","tool_call_id":"call_abc","messages":[
 {"version":"1.0","createSurface":{
   "surfaceId":"contracts-7f3c2a9e","catalogId":"swiftpro.tech:chat/v1",
   "components":[
     {"id":"root","component":"Card","child":"body","title":"Contracts (1)"},
     {"id":"body","component":"Column","children":["tbl","more"]},
     {"id":"tbl","component":"Table","rows":{"@path":"/rows"},"columns":[
       {"key":"title","header":"Contract"},{"key":"number","header":"No."},
       {"key":"status","header":"Status"},{"key":"vendor","header":"Vendor"},
       {"key":"value","header":"Value","align":"right"},{"key":"term","header":"Term"}]},
     {"id":"more","component":"Text","variant":"caption","text":{"@path":"/footnote"}}],
   "dataModel":{"rows":[{"title":"Waterfall Rider","number":"AIGCON003","status":"publish",
     "vendor":"Deel","value":"USD 10,150","term":"2026-08-17 – 2027-03-19"}],
     "footnote":"Page 1, 10 per page"}}}]}
```
The values come from the fixture in `test/readable-entity-references.test.js` (`title: "Waterfall Rider"`, `contractId: "AIGCON003"`, `status: "publish"`, `currency: "USD"`, `contractValue: 10150`, `vendor: { ..., name: "Deel" }`, `totalContracts: 1, page: 1, limit: 10`) [VERIFIED: read this session]. `_id` is never in `rows` (READABLE_REFERENCE_RULE).

### Example B: write confirm card
```json
{"tool":"postContractsInvoiceApproveByContractIdInvoiceId","tool_call_id":"call_x","messages":[
 {"version":"1.0","createSurface":{
   "surfaceId":"confirm-1b2c3d","catalogId":"swiftpro.tech:chat/v1",
   "components":[
     {"id":"root","component":"Card","child":"body","title":"Confirm: Approve invoice"},
     {"id":"body","component":"Column","children":["vals","status","btns"]},
     {"id":"vals","component":"Table","rows":{"@path":"/values"},
      "columns":[{"key":"field","header":"Field"},{"key":"value","header":"Value"}]},
     {"id":"status","component":"Badge","text":{"@path":"/statusLabel"},"tone":"secondary"},
     {"id":"btns","component":"Row","children":["ok","no"]},
     {"id":"ok","component":"Button","child":"okT","variant":"primary","disabled":{"@path":"/inert"},
      "action":{"event":{"name":"confirm_write","context":{"fingerprint":"<32-hex>"}}}},
     {"id":"okT","component":"Text","text":"Confirm"},
     {"id":"no","component":"Button","child":"noT","variant":"secondary","disabled":{"@path":"/inert"},
      "action":{"event":{"name":"cancel_write","context":{"fingerprint":"<32-hex>"}}}},
     {"id":"noT","component":"Text","text":"Cancel"}],
   "dataModel":{"values":[{"field":"action","value":"approved"}],
     "status":"pending","statusLabel":"Awaiting confirmation","inert":false,
     "expiresAt":"2026-12-07T10:05:00.000Z"}}}]}
```
State change after a click (sent in the userAction response):
`{"version":"1.0","updateDataModel":{"surfaceId":"confirm-1b2c3d","path":"/","value":{...same values, "status":"confirmed","statusLabel":"Confirmed","inert":true}}}`
Use `path:"/"` with a full value, or three single-key updates. Statuses are `confirmed | cancelled | expired | failed`.

## Backend Integration Map (`swifter-backend@origin/mcp`)

All line numbers are from `git show origin/mcp:<path>` this session.

| Where | What exists | Change |
|-------|-------------|--------|
| `chatService.js:1753` `executeTools(toolCalls, userToken, res, initialUserQuery, streaming = true, toolExecutor = null, toolErrorSink = null)` | 7 positional params. `toolErrorSink` array pattern | Add an 8th param `surfaceSink = null` (array of log summaries), mirroring `toolErrorSink` |
| `chatService.js:1776` | `toolParams.token = userToken` set **before** the executor (gate) runs | Note: gate params include the token. `fingerprintAction` strips it; stored params must strip it too |
| `chatService.js:1779-1788` | cache hit returns `{content: cached}` **before** any `tool_result`. `toolCache` = `NodeCache({stdTTL: 300})` (line 19), value = formatted string | Add `surfaceProjectionCache` (same key, same TTL) holding `project(raw)` output. On a hit, `render` with **fresh surfaceIds** and emit `a2ui`. Do not change the `toolCache` value type |
| `chatService.js:1823-1824` | `const rawResult = result.result \|\| result; const formatted = formatToolResult(toolName, rawResult, initialUserQuery);` | Builders take `rawResult` (same input as the formatter) |
| `chatService.js:1829-1844` | `if (rawResult && rawResult.type === "binary_export") { document_ready } else { tool_result }` | In the `else`, **after** writing `tool_result`: `const surface = safeBuildSurface(toolName, rawResult, toolCall.id)`. If non-null, `res.write(\`event: a2ui\ndata: ${JSON.stringify(surface)}\n\n\`)` and push a summary to `surfaceSink`. Wrap in try/catch and log on failure. A builder error must never change `formatted` or the tool message (D-02) |
| `chatService.js:1846-1852` catch | Blocked writes land here (`err.code === "WRITE_CONFIRMATION_REQUIRED"`), emit `tool_error` and are recorded via `recordToolError` | Add: if `err.code === "WRITE_CONFIRMATION_REQUIRED" && streaming && res && err.fingerprint`, emit the confirm-card `a2ui` (fields from the error, below) after `tool_error`. Push a summary to `surfaceSink` |
| `chatService.js:2094` `handleStreamingChat(...)`, `:2133` calls `executeTools(..., toolExecutor, toolExecutionErrors)` | — | Create `const surfaces = []`, pass it as the 8th arg, and add `surfaces` to the `logChatInteraction` call at `:2169-2180` |
| `chatService.js:1286` `formatContractListResponse` / `:1268` `contractListRow` | Unwraps `parsed.data ?? parsed`, then `envelope.contracts ?? envelope.docs ?? envelope.data` or an array. Row fields: `title \|\| name`, `contractId \|\| msaContractId`, `status`, `vendor?.name`, `contractValue ?? originalContractValue`, `currency`, `startDate`/`endDate` (sliced to 10 chars), `_id`. Total = `totalContracts ?? total ?? items.length`, plus `page`, `limit` | Builder `project` must use **the same unwrap and field fallbacks**. Extract a shared `parseContractListEnvelope(data)` helper so formatter and builder cannot drift. Format money exactly as `rowLine` does: `` `${currency \|\| ""} ${value.toLocaleString("en-US")}`.trim() `` |
| `chatService.js:1459-1461` | Contract-list tools routed to this formatter: **`getContracts`, `getContractsMe` only** | First-slice registry keys = those two. `getVendorContracts(Me)`, `getUserContracts`, `getVendorMsaContracts(Me)`, `getUserMsaContracts` currently fall to `formatGenericResponse`. Out of the first slice unless verified to share the envelope |
| `chatService.js:1222` `formatDashboardResponse`, `:1243` `isPortfolioDashboardTool` (`/^get(Portfolio\|ApproverContracts\|VendorContracts)Dashboard/`, excluding `...ByContractId`), `:1194` `emitFlattened` | Flattens to `- path: rendered` lines | Slice 2: refactor `emitFlattened` to also produce `[{path, rendered}]` entries, and render dashboard tiles/table from **the same entries** so the visual and the text cannot disagree. Raw shapes for the 17 `getPortfolioDashboard*` tools are **not in the repo** (Open Question 2) |
| `chatService.js:996` `extractText(data)` | Unwraps MCP `{content:[{type:"text", text}]}` | Reuse it in builders (export it or move it to a shared util) |

**New file `src/integration/a2uiSurfaces.js` (proposed API):**
```js
// A2UI spec pinned: v1.0 (https://a2ui.org/specification/v1.0-a2ui/). Do not mix versions.
export const A2UI_VERSION = "1.0";
export const SWIFTPRO_CATALOG_ID = "swiftpro.tech:chat/v1";
export const LIMITS = { maxRows: 50, maxCellChars: 200, maxPayloadBytes: 64 * 1024 };
// builder = { project(rawResult) -> projection|null, render(projection, {surfaceId}) -> A2UI message[] }
export const SURFACE_BUILDERS = { getContracts: contractList, getContractsMe: contractList };
export function hasSurfaceBuilder(toolName) {}
export function buildToolSurface(toolName, rawResult, { toolCallId, newId = randomUUID }) {} // -> {tool, tool_call_id, messages} | null
export function renderFromProjection(toolName, projection, { toolCallId, newId }) {}       // cache-hit path
export function buildWriteConfirmSurface({ toolName, shownParams, fingerprint, expiresAt, toolCallId, newId }) {}
export function buildActionStatusUpdate(surfaceId, status) {}  // -> [updateDataModel]
export function validateA2uiMessages(messages) {}              // structural check; throws on violation
export function summarizeSurface(payload) {}                   // -> {tool, surfaceId, kind, componentTypes, rowCount}
```
`buildToolSurface` must return `null` for empty or unparseable results, and run `validateA2uiMessages` plus a byte-size check before returning. On overflow, cap the rows and set the footnote "Showing 50 of N".

**Confirm-card value rendering:** show `toolName` as a humanized label (a small explicit map for the gated tools in the first slice, otherwise split the camelCase name). Show body fields from `shownParams.body` as `{field, value}` rows. **Drop** `files`, `token`, and any value matching `/^[0-9a-f]{24}$/i` (path ObjectIds) per READABLE_REFERENCE_RULE. Stringify scalars and truncate to `maxCellChars`. Values originate in model-generated arguments, so they are untrusted text (rendered as text only).

**`chatRouter.js` (route handler):** `createChatRouteHandler` at `:505`. The body is destructured at `:526-535` (`messages, files, attachments, userToken, model, options, stream, feedback`). Token: `req.userToken || bodyUserToken` (`:540`). Rate limit: `chatRateLimiter.check(resolveSessionKey(userToken))` (`:553-563`). Messages validation: `:548`. `sessionKey` at `:577`. SSE headers at `:715-718` (`Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `flushHeaders()`), heartbeat at `:720`. Gate created at `:674-680` with `requestId: randomUUID()`. Route table `chatRouteDefinitions` at `:794-899` (sources: `unified, rfp, manager, vendor, evaluator, vendor_rfp, user, approver, subscription`), mounted at `:901-903`. `router.use(routeAuthorization)` at `:154`.

- **Insert the `userAction` branch right after the rate-limit block (`:563`) and before the messages check (`:548` must be reordered or bypassed).** It needs `userToken`, `sessionKey`, the route's executor factory, and SSE setup. Put the logic in a helper `handleUserActionRequest({ req, res, userToken, source, resolveSourceExecutor, logger })` so it is testable.
- **Executor selection:** a pending action created on `/manager` may be confirmed by a request that `routeAuthorization` routes to `/` (an empty prompt makes the intent `ambiguous`, which routes dual-capability users to `unified`). `createUnifiedToolExecutor` (`:328-338`) dispatches procurement, subscription and contract-manager tools, but **not vendor/user/approver** tools (falls back to MCP). So **store `source` on the pending action** and resolve the executor by `pending.source` from `chatRouteDefinitions` (`createToolExecutor(userToken)` or `toolExecutor`). Wrap it with `createAttachmentAwareExecutor({ executeTool, uploadedFiles: pending.uploadedFiles, getToolByName })` using that route's `getToolByName` (or `buildToolLookup(tools)`). Make `resolveSourceExecutor` an injectable handler option (default: lazy lookup in `chatRouteDefinitions`) so tests can stub it.
- **`routeAuthorization.js`:** `getPromptText(req.body?.messages, ...)` returns `""` for a missing or empty array, so a userAction body with `messages: []` passes auth (`isAi` and the signature are still enforced at `:236-270`). No change needed.

## FE Integration Map (this worktree)

| Where | What exists | Change |
|-------|-------------|--------|
| `src/App.tsx:22` | `CHAT_URL = \`${MCP_BASE_URL}/chat/\`` | Same URL for userAction |
| `src/App.tsx:145-175` `postChat(message, stream, attachments)` | Body `{userToken: token, stream, messages:[{role:'user',content}], attachments?}`. Token goes **in the body** (no cookie) | Add `postUserAction(action)` with body `{userToken, stream: true, messages: [], userAction: {version: "1.0", action}}` |
| `src/App.tsx:178-247` `parseMcpStream(response, onContent, onTool?, onDocument?)` | `switch (currentEvent)` at `:219`: `content`, `tool_start/tool_cached`, `tool_result/tool_error`, `document_ready` (`:231`). `currentEvent` is not reset on blank lines. Defined *inside* `App` (not testable alone) | **Extract** to `src/lib/parseMcpStream.ts` (pure; same signature plus `onSurface?`) so Vitest can feed it a `Response` built from a string. Add `case 'a2ui'`: if `Array.isArray(p.messages)` call `onSurface(p)`. No other validation here; the store validates |
| `src/App.tsx` `handleAIChatMessageStream` | Wires `onDelta`, `onTool`, `onDocument` | Pass a new `onSurface` through. Add `handleUserAction(action, onDelta, onSurface)` that calls `postUserAction` + `parseMcpStream`. Pass it as a new prop `onUserAction` to `AssistantWidget`/`AIChatWidget` |
| `AIChatWidget/index.tsx:56-78` `AIChatWidgetProps.onStreamMessage(message, attachments, onDelta, onTool?)` | — | Add optional 5th param `onSurface?: (p: A2uiEventPayload) => void` and a new prop `onUserAction?` |
| `AIChatWidget/index.tsx:409-438` | Placeholder AI message `aiMessageId`. Deltas appended via `setCustomMessages(prev.map(...))` | In the `onSurface` callback: `dispatchSurfaces(p.messages)` into a **side map keyed by surfaceId** (`useReducer`), and append the created surfaceIds to `aiMessageId`'s `surfaceIds`. A side map is needed because a userAction response updates a surface that lives in an *earlier* message |
| `src/hooks/useAIChat.ts:18-25` `interface Message {id, content, sender, timestamp, referencedMessage?, attachments?}` (imported by index.tsx:32) | — | Add `surfaceIds?: string[]` |
| `AIChatWidget/index.tsx:579-591` `renderMessage` → `<MessageContainer .../>` (memoized) | — | Pass `surfaces` (resolved from the map for this message) and `onAction`. Memo still works if the surface objects are immutable per update |
| `MessageContainer.tsx:51` `memo(...)`, markdown at `:296-302` (`rehypePlugins={[rehypeHighlight, rehypeRaw]}`) | — | Render `<SurfaceErrorBoundary><A2uiSurface .../></SurfaceErrorBoundary>` for each surface **after** the markdown block (`:302`) and before the metadata (`:305`). An AI message with no content but a surface must still render |

**Proposed FE files:** `src/components/layouts/AIChatWidget/a2ui/{types.ts, surfaceStore.ts, resolvePointer.ts, catalog.tsx, A2uiSurface.tsx, SurfaceErrorBoundary.tsx}` plus `__tests__/`. `surfaceStore.ts` is a pure reducer `applyA2uiMessages(state, messages) → state`. It accepts only `version === "1.0"`, exactly one known key, a known `surfaceId`, and the limits. It drops invalid messages with `console.warn` and never throws.

**Action dispatch (FE):** on a Button click, resolve `action.event.context` (literals plus `@path`) and build `{name, surfaceId, sourceComponentId: component.id, timestamp: new Date().toISOString(), context}`. If `name` is `confirm_write` or `cancel_write`, call `onUserAction`, which shows a new AI message for the deterministic reply and applies returned `a2ui` updates by surfaceId. Any other name (D-10) calls `handleSendMessage(userMessage)` as a normal chat turn. Disable the button optimistically (local `pending` flag) to prevent double clicks.

## Write-Gate Confirm Design

**Current guarantees** (writeGate.js, read this session):
- **Per-user:** `byUser: Map<userKey, Map<fingerprint, action>>`. The key comes from `resolveSessionKey(userToken)`: `u:<userId>` when the JWT verifies with `JWT_SECRET`, otherwise `t:<sha256(token)[:32]>`.
- **Expiry:** `DEFAULT_TTL_MS = 5 * 60 * 1000`, env `WRITE_CONFIRMATION_TTL_MS`, swept lazily by `#sweep`.
- **Caps:** `MAX_PENDING_PER_USER = 5` (oldest evicted), `MAX_USERS = 5000`.
- **Single-use plus a different request:** `take(userKey, fingerprint, requestId)` returns `null` if the action is missing or expired or `action.requestId === requestId`. Otherwise it deletes the action and returns `{...action, commit(), restore()}`. `restore()` re-inserts it with the original expiry, and only if not yet expired.
- **Fingerprint:** `sha256(\`${toolName}:${canonical(rest)}\`).slice(0, 32)` over params minus `token`, minus `body.files`, minus `SERVER_ASSIGNED_BODY_FIELDS` (e.g. `responder` for the two vendor deliverable-submit tools), with sorted keys.
- **Recorded action today:** `store.add(userKey, fingerprint, { toolName, requestId, uploadedFiles, serverAssignedBody })`. **No params, no source.**
- **Thrown error:** `WriteConfirmationRequired(toolName, params)` with `code = "WRITE_CONFIRMATION_REQUIRED"`. The message embeds the token-stripped args (first 1500 chars).

**Minimal change (does not weaken any guarantee):**
1. `createWriteGate({..., source})` adds the new opt `source`. chatRouter passes `source` at `:674-680`.
2. In the block path, store `{ toolName, params: stripToken(params), source, requestId, uploadedFiles, serverAssignedBody }`. Attach `fingerprint`, `toolName`, `shownParams` (token-stripped) and `expiresAt` (ISO) to the thrown `WriteConfirmationRequired`. The message text stays the same, so the model behaviour and the "yes" path do not change.
3. `PendingActionStore.cancel(userKey, fingerprint) → boolean` (sweep, then delete).
4. ```js
   export async function runPendingAction({ store = pendingActions, userKey, fingerprint, requestId, userToken, resolveExecutor, onEvent = () => {} }) {
     if (!/^[0-9a-f]{32}$/.test(String(fingerprint))) return { status: "invalid" };
     const pending = store.take(userKey, fingerprint, requestId);       // single-use, expiry, per-user, other-request
     if (!pending || !pending.params) return { status: "unavailable" }; // expired, consumed, evicted, or legacy entry
     if (fingerprintAction(pending.toolName, pending.params) !== fingerprint) { pending.restore(); return { status: "unavailable" }; }
     const execute = resolveExecutor(pending.source, pending.uploadedFiles);
     onEvent({ type: "write_confirmed", toolName: pending.toolName, via: "userAction" });
     try {
       const result = await execute(pending.toolName, withPinnedServerFields({ ...pending.params, token: userToken }, pending));
       pending.commit(); return { status: "executed", toolName: pending.toolName, result };
     } catch (error) { pending.restore(); return { status: "failed", toolName: pending.toolName, error }; }
   }
   ```
   Tool name and args **only** come from the store. The client contributes `fingerprint` (lookup key) and the bearer token (identity). `requestId` is a fresh `randomUUID()` per HTTP request, so the same-request rule holds automatically.
5. **userAction handler semantics:**
   - Validate `userAction.version === "1.0"`, `action.name ∈ {confirm_write, cancel_write}`, `fingerprint` matching `/^[0-9a-f]{32}$/`, and `surfaceId` matching `/^[A-Za-z0-9_-]{1,80}$/` (it is echoed back). Otherwise respond `400 {code: "INVALID_USER_ACTION"}`.
   - Confirm: `runPendingAction` → SSE `a2ui` `updateDataModel` (`confirmed`/`failed`/`expired`; `unavailable` maps to `expired` with the label "No longer available") + `content` (deterministic text, e.g. "Done: Approve invoice." or "This confirmation has expired. Ask again to start over.") + `done`.
   - Cancel: `store.cancel` → `cancelled` + `content` "Cancelled. Nothing was changed." + `done`.
   - Add a `{role:"user", content:"[Confirmed via button] <label>"}` / `{role:"assistant", content:<text>}` pair to `conversation` so the next model turn knows the outcome. Log through `logger(...)` with `aiModel: "user-action"`, `prompt: "[userAction] confirm_write <toolName>"`, `toolsUsed: [toolName]`.
   - Do **not** call the LLM in the first slice (Open Question 1).
6. The "yes" path is unchanged: `createWriteGate` still calls `store.take` with the model's re-issued call. Whichever path consumes the action first wins. The other then sees `null` (card → "No longer available"; text "yes" → re-blocked as today).

## Pitfalls & Security

1. **Spec-version name mismatch.** Planning from CONTEXT names (`surfaceUpdate`/`beginRendering`/`userAction`) would build deprecated v0.8. Use the v1.0 names everywhere, and assert `version === "1.0"` in both repos' tests.
2. **surfaceId reuse.** Spec: "surfaceId MUST be globally unique for the renderer's lifetime". A fingerprint-derived id collides when the same action is proposed twice, and so do cached replays. Use `<kind>-<randomUUID>` (injectable `newId` for tests). The FE store must ignore a `createSurface` for an existing id (warn).
3. **Cache hit hides the surface.** `executeTools` returns at `:1783-1788` before any emit. Without the projection cache, a repeated question within 300 s shows no table.
4. **Builder exceptions breaking the text answer.** Wrap every builder call. On failure, log `console.warn` and emit nothing. `formatted` stays the tool message (D-02, GENUI-04).
5. **Stored params missing.** Without step 2 above, a userAction can only run if the model happens to re-issue the call. That is not what D-09 says.
6. **Executor/source mismatch.** Running a vendor tool through the unified executor silently goes to the MCP fallback (`chatRouter.js:335-336`). Always resolve by `pending.source`.
7. **In-memory store.** Pending actions live in one process. Restarts and multiple replicas lose them, so the card must handle `unavailable`. This is already true for "yes".
8. **Eviction.** A 6th blocked write evicts the oldest (`MAX_PENDING_PER_USER = 5`). An older card's Confirm then returns `unavailable`. This is expected; label it clearly.
9. **XSS via prop spreading.** Record fields are user-entered (titles, vendor names), and confirm values come from model-generated args. Never `{...props}` JSON onto DOM or shadcn components: a JSON key `dangerouslySetInnerHTML`, `style`, `href` or `on*` would pass straight through. Pick props explicitly, map `variant`/`tone`/`align` enums to fixed classes, render strings as React text children only, and do not render Markdown in `Text`. The first slice catalog has no URL props. If `Link`/`Image` are added later, allowlist `https:` and same-origin only and reject `javascript:`/`data:`.
10. **JSON Pointer prototype pollution and traversal.** Resolve with `Object.hasOwn` at each step, reject `__proto__`/`constructor`/`prototype` segments, and unescape `~1`/`~0` per RFC 6901. `updateDataModel` must never write those keys.
11. **Graph attacks in the adjacency list.** Children ids can form cycles or point to missing ids. Render with a visited set plus a max depth (e.g. 12). A missing child renders nothing.
12. **Unbounded size.** BE caps: 50 rows, 200 chars per cell, 64 KB per `a2ui` event. FE caps: reject an event over 256 KB, more than 300 components, or a table over 200 rows. Drop with a warning and keep the markdown.
13. **Stale card.** Disable buttons when `Date.now() > Date.parse(dataModel.expiresAt)`. Re-check on click and on a 30 s interval. The server is authoritative, so clock skew only affects UX.
14. **Replayed or forged fingerprints.** A replay fails because `take` deletes on commit. A forged or another user's fingerprint misses the caller's own `byUser` map. An attacker needs the victim's bearer token, which already lets them send "yes", so the fingerprint grants nothing new.
15. **CSRF.** The token travels in the JSON body (`App.tsx` `userToken: token`) or the `Authorization` header (`routeAuthorization.extractToken`), not in cookies, so a cross-site form cannot forge a userAction. CORS is unchanged (`corsConfig.js`).
16. **Auto-fired actions.** The FE must send `confirm_write` **only** from a user click handler: never on mount, on stream replay, or from text. The click is what keeps the "separate user request" guarantee meaningful.
17. **Pre-existing risk (out of scope, flag only):** `MessageContainer.tsx:298` enables `rehype-raw` on model markdown without sanitization. Model text can echo user-entered record HTML. Surfaces must not inherit this pattern.
18. **ChatLog field silently dropped.** `CreateChatLogDTO` (`origin/dev:src/dto/chatLog.dto.ts:15-31`) is a non-strict `z.object`, so unknown keys are stripped. The mcp side already sends `accessBoundary`, and it is *not* in the DTO, so it is dropped today. `surfaces` needs DTO **and** model **and** `mongoose.gen` (`npm run gen-interface` = `mtgen ./src/model -o=./src/interface`) changes on `dev`. Log a summary only (`{tool, surfaceId, kind, componentTypes, rowCount}`), never row data (PII and size; the ChatLog TTL is 180 days).

## Validation Architecture

(`workflow.nyquist_validation` is `false` in config. The section is included because the orchestrator asked for it.)

**BE:** `node --test "test/*.test.js"` via `npm test` (package.json `"test"` also smoke-imports `constants.js`, `VENDOR_TOOLS.js`, `chatRouter.js`, `server-logic.js`). Single file: `node --test test/a2ui-surfaces.test.js`. Run it in a **worktree of `mcp`**, not the `dev` working copy. Mirror `test/security-controls.test.js:85-170` (`gateFixture`, `PendingActionStore({ttlMs, now})`), `test/contract-attachments.test.js:422-452` (`mockResponse()` with `writes[]`) and `:455+` (`createChatRouteHandler` with injected `toolExecutor` + `streamingHandler`/`nonStreamingHandler`), and `test/readable-entity-references.test.js:72-118` (contract fixture).

**FE:** `npx vitest run src/components/layouts/AIChatWidget/a2ui src/lib/__tests__/parseMcpStream.test.ts` (config `vitest.config.ts`: jsdom, `vitest.setup.ts`, globals). The worktree has **no `node_modules`**, so run `pnpm install` first (pnpm 12.6.0 present). Mirror `src/App.test.tsx` (RTL + `@testing-library/jest-dom/vitest`).

| Req | Behavior proven | Test (file :: case) | Failure looks like |
|-----|-----------------|---------------------|--------------------|
| GENUI-02 | Builder rows equal raw fields; no `_id`; version `1.0`; catalogId pinned | BE `test/a2ui-surfaces.test.js` :: "contract list surface mirrors raw result" (fixture from readable-entity-references) | `deepEqual` diff on rows, or `/[0-9a-f]{24}/` matches the JSON |
| GENUI-02 | Formatter and builder agree on the same envelope variants (`data.contracts`, `data.data`, bare array) | same file :: table-driven over 3 envelopes | row count/title mismatch |
| GENUI-02 | Empty, garbage or huge input returns null or a capped surface ≤ 64 KB with footnote | same file :: "caps rows and bytes" | size assertion fails |
| GENUI-01 | `executeTools` writes `event: a2ui` after `tool_result` for `getContracts`, none for other tools, and still on a cache hit (fresh surfaceId) | BE `test/a2ui-stream.test.js` using `mockResponse` | missing/duplicated event, or same surfaceId twice |
| GENUI-04 (BE) | Throwing builder does not alter the tool message | same :: stub a builder to throw | tool `content` differs from `formatToolResult` |
| GENUI-03 | Blocked write emits confirm card whose action context has only `fingerprint`; card JSON has no `token` | BE `test/a2ui-write-confirm.test.js` | extra context keys, or token substring found |
| GENUI-03 | userAction confirm runs the **stored** call exactly once with the current token; replay → `unavailable`; other user → `unavailable`; expired (`now` clock) → `unavailable`; same requestId → refused; cancel → nothing ever runs; tampered fingerprint → 400/unavailable; body `toolName`/`args` ignored | same file, `createChatRouteHandler` + `resolveSourceExecutor` stub recording calls | `calls.length !== 1`, or the call used client-supplied args |
| GENUI-03 | "yes" path still works, and the first consumer wins | extend `security-controls.test.js` | existing tests red |
| GENUI-05 (BE) | `logChatInteraction` payload includes `surfaces` summary without row data | extend `security-controls.test.js:366+` (`buildChatLogPayload`) | `rows` present or `surfaces` missing |
| GENUI-05 (API) | DTO accepts `surfaces`, model persists it | dev-line test or manual POST | field absent in Mongo |
| GENUI-01 | `parseMcpStream` dispatches `a2ui` payloads, handles split chunks, ignores malformed JSON | FE `src/lib/__tests__/parseMcpStream.test.ts` (build `new Response(stream)`) | `onSurface` not called / called with junk |
| GENUI-01 | Store: create → update → statuses; duplicate create ignored; unknown surface ignored; wrong version dropped | FE `a2ui/__tests__/surfaceStore.test.ts` | state snapshot mismatch |
| GENUI-04 | Unknown component dropped + `console.warn`; `{"dangerouslySetInnerHTML":{...}}` / `<script>` in text renders as literal text; cycle and depth guard; bad payload → markdown still visible (error boundary) | FE `a2ui/__tests__/A2uiSurface.test.tsx` (`container.querySelector('script') === null`, `getByText('<img src=x onerror=alert(1)>')`) | element injected, test hangs (cycle), or widget throws |
| GENUI-03 (FE) | Confirm click sends `{version:"1.0", action:{name:"confirm_write", context:{fingerprint}}}` only; buttons inert after a click and after `expiresAt` | same file with `vi.fn()` onUserAction + fake timers | payload has extra fields; second click fires |
| Manual (UAT) | Real contract-list question renders a table matching the API; real gated write confirm/cancel | browser QA on dev env | visual mismatch |

**Gate:** BE `npm test` green in the mcp worktree. FE `npx vitest run` (scoped, then full) plus `npx tsc --noEmit` green.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | both repos | ✓ | v22.23.3 | — |
| pnpm | FE install | ✓ | 12.6.0 | npm 10.9.9 |
| FE `node_modules` in this worktree | Vitest | ✗ | — | `pnpm install` in the worktree (main checkout has `node_modules/.bin/vitest`) |
| `swifter-backend` mcp checkout | BE edits/tests | ✗ (working copy is on `dev`; must not switch) | origin/mcp `43e0a947` | `git -C .../swifter-backend worktree add ../swifter-backend-mcp origin/mcp` (new branch) |
| Running mcp service + OpenRouter key | manual UAT only | unknown | — | Unit tests stub the model (`tool-call-roundtrip.test.js` pattern) |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `swiftpro.tech` is a domain the company owns, acceptable for the catalog id | Message Reference | Cosmetic. Change the constant |
| A2 | Running a pending action through the executor of `pending.source`, while the userAction request itself was routed elsewhere, is acceptable authz (same user, ≤5 min, upstream API re-checks the token) | Backend map | If security review disagrees: require `pending.source === source`, and have the FE post to `/chat/<route>` from a server-supplied allowlisted path |
| A3 | Deterministic userAction reply (no LLM call) is acceptable UX for slice 1 | Write-Gate | User may expect a narrative summary (Open Question 1) |
| A4 | Vendor/user/MSA contract-list tools have a different envelope (they are not routed to `formatContractListResponse`) | Backend map | If they share it, they are cheap extra registry keys |
| A5 | Plain-text `Text` (no Markdown) is acceptable even though the basic-catalog Text "supports simple Markdown" | Catalog | It is our own catalog, so there is no conformance issue |
| A6 | `@a2ui/react` bundle/DOM drawbacks are judged from package metadata and README, not measured in this app | Summary | The renderer decision could be revisited with a spike |

## Open Questions (RESOLVED)

1. **userAction reply: deterministic or LLM?** Deterministic text is recommended (cheap, no new injection surface). The alternative is to append the tool result to history and call `streamFinalResponse` (tools-less) for a narrative.
   RESOLVED: fixed server text, no LLM call (assumption A-01 → 05-06 `USER_ACTION_REPLIES`; the FE streams it as content in 05-07).
2. **Dashboard raw shapes.** The 17 `getPortfolioDashboard*` routes live in another service (the `origin/dev` tree has none). Capture real fixtures (the `test/contract-sweep/harvest.mjs` tooling exists) before planning slice 2. Recommendation: build slice 2 on the refactored `emitFlattened` entries so no shape knowledge is duplicated.
   RESOLVED: 05-08 Task 1 is a capture checkpoint for four real dashboard bodies (resume "fixtures saved", or "use-mocks" to transcribe the FE Playwright mocks) (assumption A-02). The builder parses the `- path: value` lines that `formatDashboardResponse` already emits (`ctx.formatted`), which reuses the `emitFlattened` shape knowledge without refactoring it or duplicating it.
3. **Readable record names in the confirm card.** The gate only knows ids plus the body. "Approve invoice INV-0042" needs a lookup or a per-tool label map. Recommendation for slice 1: a humanized action label plus body values, with the model text above naming the record.
   RESOLVED: humanized action label plus the gated body values; no record lookup (assumption A-03 → 05-04 `humanizeToolName`, `confirmValueRows`).
4. **Schema conformance test.** Should BE tests validate against the vendored v1.0 `agent_to_renderer.json` with `ajv` plus a hand-written `swiftpro.tech:chat/v1` catalog schema? This adds a devDependency and a catalog file. The structural validator is enough for slice 1.
   RESOLVED: structural validation in code, no ajv and no vendored schema (assumption A-04 → 05-01 `validateA2uiMessages`; FE reducer checks in 05-05).
5. **Backend PR targets.** The FE goes to `fix/phase2-bug-fixes`. The mcp changes presumably go to `mcp` and the ChatLog DTO/model to `dev` in `swifter-backend`. Confirm with the user. Deploy order: the API DTO first, or the mcp `surfaces` field is silently stripped (harmless).
   RESOLVED (user decision): chat-service PR `feat/a2ui-surfaces` (from origin/mcp) → `mcp`; ChatLog PR `feat/chatlog-surfaces` (from origin/dev) → `dev`; FE PR → `fix/phase2-bug-fixes`. Ship the ChatLog change before or together with mcp; if mcp deploys first the `surfaces` field is dropped harmlessly. Recorded in 05-01, 05-03 and 05-09.

## Sources

### Primary (HIGH)
- github.com/a2ui-project/a2ui `specification/versions.json`, `specification/v1_0/json/{agent_to_renderer,renderer_to_agent,common_types,sample}.json`, `specification/v1_0/test/cases/contact_form_example.jsonl`, `specification/v1_0/docs/evolution_guide.md`, `specification/v0_8/json/{server_to_client,client_to_server}.json`, `typescript/renderers/react/{README.md,src/index.ts}` (raw.githubusercontent.com, fetched 2026-12-07)
- https://a2ui.org/specification/v1.0-a2ui/ (basic catalog component list, catalog resolution, "no fallback")
- npm registry: `npm view @a2ui/react`, `@a2ui/web_core`, `a2ui-react` (versions, time, deps, exports); gsd package-legitimacy check
- Code read this session: `swifter-backend@origin/mcp` `src/integration/{writeGate,chatService,chatRouter,chatLogger,sessionKey,routeAuthorization,contractAttachments,index}.js`, `src/config/*_TOOLS.js` tool names, `test/{security-controls,readable-entity-references,contract-attachments,tool-call-roundtrip}.test.js`, `package.json`; `swifter-backend@origin/dev` `src/model/ChatLog.model.ts`, `src/dto/chatLog.dto.ts`, `src/route/chatLog.route.ts`, `ChatLogController.ts`, `ChatLog.service.ts`; FE `src/App.tsx`, `AIChatWidget/index.tsx`, `MessageContainer.tsx`, `hooks/useAIChat.ts`, `components/ui/{card,table,badge,button,chart}.tsx`, `vitest.config.ts`, `vitest.setup.ts`, `App.test.tsx`, `package.json`

### Secondary (MEDIUM)
- GitHub API commit history for `specification/versions.json` and `typescript/renderers/react` (activity, v1.0 date)
- developers.googleblog.com A2UI v0.9 post (search result only, not relied on)

## Metadata
- Standard stack: HIGH (no new deps; versions read from package.json and the registry)
- A2UI wire format: HIGH (schemas downloaded). Catalog props: MEDIUM (our design, within the spec)
- Backend/FE integration points: HIGH (file:line read this session)
- Renderer decision: MEDIUM (evidence-based judgement)
- **Valid until:** about 2027-01-07 (A2UI moves fast; re-check versions.json before slice 2)
