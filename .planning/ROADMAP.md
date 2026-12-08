# Roadmap — Phase-2 QA + BE-Gap Remediation

**Milestone:** v1.0 · **Mode:** standard · **Granularity:** coarse

3 phases covering all v1 requirements. This is incremental remediation on a live brownfield app; phases group ongoing workstreams rather than a build-from-scratch sequence.

## Phases

### Phase 1: BE-Unblocked FE Gap Wiring

**Goal:** Wire the frontend to the endpoints the backend spec (docs.json v2.3.0) unblocked, with contract↔MSA parity, so each gap is usable end-to-end.
**Requirements:** GAP-01, GAP-02, GAP-03, GAP-04, GAP-05, PAR-01
**Success Criteria:**
1. RFI respond/close/edit work for the assigned parties on contract and MSA
2. Per-item security approve is available to the owning manager on contract and MSA
3. Vendor personnel is managed from a dedicated tab on contract and MSA
4. Change Orders Impact (and peers) render real BE values with no fabricated defaults
5. Manager can onboard-and-assign a PM by email

### Phase 2: QA Bug-Batch Remediation

**Goal:** Close prioritized QA items from the SwiftPro review docs, screenshot-authoritative and role-safe.
**Requirements:** QA-01, QA-02, PAR-01
**Success Criteria:**
1. Prioritized review-doc items are fixed and verified per-item
2. No fix leaks actions or data across roles
3. Shared contract/MSA flows stay in parity after fixes

### Phase 3: FE Cleanup & Hardening

**Goal:** Remove dead paths left by BE endpoint relocation/removal and add coverage for the new lifecycle flows.
**Requirements:** HARD-01, HARD-02, HARD-03
**Success Criteria:**
1. No role calls a removed/relocated BE endpoint (dead branches pruned)
2. RFI close/edit and vendor-personnel flows have automated tests
3. FE dual-read guards remain where the BE spec is ambiguous

### Phase 4: Multi-Role Access (QA #177)

**Goal:** Let one user hold up to two roles (BE shipped `User.roles` in the identity service) and operate as one active role at a time, switchable from the header — without rearchitecting the single-role-to-the-bone FE.
**Requirements:** ROLE-01, ROLE-02, ROLE-03
**Success Criteria:**
1. `useUserRole` resolves an active role from `user.roles`; single-role users and all existing guards behave exactly as before
2. A header switcher appears only for multi-role users and re-scopes role-keyed data on switch
3. Create/Edit user dialogs assign 1–2 roles, enforce the allowed pairs (approver/evaluator, contract_manager/procurement), and round-trip `roles: string[]`
4. Role name↔id mapping is verified against a real `/users/me` payload before the resolver is finalized

### Phase 5: A2UI Generative UI in AI Chat

**Goal:** Let the AI chat show structured, interactive views (tables, dashboards, confirm cards) instead of markdown only, using Google's A2UI declarative format. The backend `mcp` service builds each surface deterministically from tool results, and the FE renders it from a trusted shadcn catalog. Button clicks go back to the server as `userAction`, and write confirmations go through the existing server write gate.
**Requirements:** GENUI-01, GENUI-02, GENUI-03, GENUI-04, GENUI-05
**Depends on:** None (independent of Phases 1–4)
**Spans:** this FE repo + `swifter-backend` branch `mcp` (the OpenRouter chat service: `src/integration/chatService.js`, `chatRouter.js`, `writeGate.js`)
**Success Criteria:**
1. A contract-list question renders an A2UI table in the chat, and every value matches the tool's raw API result (no model-authored numbers)
2. A blocked write tool shows a Confirm/Cancel card. Confirm runs exactly the pending action by fingerprint, without taking arguments from the client. Cancel, an expired action or a replayed fingerprint executes nothing
3. Markdown answers still render. A missing, unknown or malformed surface falls back to text and doesn't crash the widget
4. Only catalog components render. Unknown component types are dropped and logged, never `eval`'d or injected as HTML
5. Surfaces are recorded in the chat log, and backend builders and FE renderer have automated tests

**Plans:** 9 plans

Plans:
**Wave 1**
- [ ] 05-01-PLAN.md — BE tracer: contract-list surface built from raw tool results and streamed as `event: a2ui` (mcp), plus limits, cache replay and ChatLog summary
- [ ] 05-02-PLAN.md — FE tracer: parseMcpStream extracted with the `a2ui` event, surface side store and contract table under the assistant message
- [ ] 05-03-PLAN.md — ChatLog model and DTO gain an optional `surfaces` summary field (backend dev line)

**Wave 2** *(blocked on Wave 1 completion)*
- [ ] 05-04-PLAN.md — Write gate stores params and source, runPendingAction/cancel, and the confirm card on WRITE_CONFIRMATION_REQUIRED (mcp)
- [ ] 05-05-PLAN.md — Full fail-safe renderer: all four v1.0 messages, guarded JSON Pointer, 8-type shadcn catalog, error boundary

**Wave 3** *(blocked on Wave 2 completion)*
- [ ] 05-06-PLAN.md — `userAction` request path: confirm/cancel by fingerprint with fixed replies and an adversarial test matrix (mcp)
- [ ] 05-07-PLAN.md — Confirm card interaction: fingerprint-only action, pending/expiry lock, userAction transport, non-write actions as chat turns (FE)

**Wave 4** *(blocked on Wave 3 completion)*
- [ ] 05-08-PLAN.md — Portfolio dashboard builder (table plus bar chart for flat counts), gated on captured samples (mcp)

**Wave 5** *(blocked on Wave 4 completion)*
- [ ] 05-09-PLAN.md — Cross-repo verification: all suites, wire fixture comparison, package and security gates, UAT checks

## Traceability

- Phase 1 → GAP-01..05, PAR-01
- Phase 2 → QA-01, QA-02, PAR-01
- Phase 3 → HARD-01..03
- Phase 4 → ROLE-01..03
- Phase 5 → GENUI-01..05
