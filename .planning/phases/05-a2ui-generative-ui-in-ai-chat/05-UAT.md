---
status: testing
phase: 05-a2ui-generative-ui-in-ai-chat
source: [05-VERIFICATION.md]
started: 2026-12-07T13:35:16Z
updated: 2026-12-07T14:15:44Z
---

## Current Test

number: 1
name: Contract table renders from live data
expected: |
  On a live stack (OPENROUTER_API_KEY set), ask "show my contracts". An A2UI table appears under the markdown answer and every value matches the Contracts page. No raw Mongo ObjectIds are shown.
awaiting: user response

## Tests

### 1. Contract table renders from live data
expected: On a live stack, "show my contracts" shows a table under the markdown answer whose values match the Contracts page. No raw ObjectIds.
result: [pending]

### 2. Confirm / Cancel on a gated write
expected: On a test record, Cancel leaves it unchanged. Confirm changes it exactly once. The card shows readable target info (WR-01), and its buttons stay disabled afterwards.
result: [pending]

### 3. Expiry and typed "yes"
expected: After 5 minutes the card is inert or the server answers "expired", and nothing runs. A typed "yes" confirmation still works.
result: [pending]

### 4. Portfolio dashboard surfaces
expected: The invoice-status card shows a chart and a table. Every number matches the dashboard page and the assistant's text.
result: [pending]

### 5. Markdown fallback and ChatLog summary
expected: Plain answers render with no surface and no console errors. The ChatLog row on the dev API has a surfaces summary and no rows.
result: [pending]

### 6. CR-01 failed write on a live upstream
expected: A button confirm on a write whose upstream fails with isError:true or success:false shows "Failed..." and can be retried. No successful real write returns success:false.
result: [pending]

### 7. Visual look in the chat bubble
expected: The contract table, confirm card and dashboard chart look right inside the chat bubble, in light and dark mode.
result: issue
reported: "Mocked browser run (src/e2e/ai-chat-a2ui.e2e.spec.ts): at the widget's default width the contract table is clipped on the right. Vendor is cut off and Value and Term are out of view. The wrapper scrolls horizontally (overflow-auto) but shows no cue. Confirm card and dark mode look fine."
severity: minor

### 8. Accept the pre-existing mcp test failure
expected: Accept 569/570 (test/contract-attachments.test.js multipart on Node 22, unchanged by Phase 5) with the override YAML in 05-VERIFICATION.md, or fix it.
result: [pending]

### 9. Sign off the five judgment-tier prohibitions
expected: Confirm the five prohibitions listed in 05-VERIFICATION.md (from 05-01, 05-03, 05-06, 05-07, 05-08) hold.
result: [pending]

## Summary

total: 9
passed: 0
issues: 1
pending: 8
skipped: 0
blocked: 0

## Gaps

- truth: "Surfaces look right inside the chat bubble"
  status: failed
  reason: "Contract table is clipped at the default widget width; Value and Term columns need a horizontal scroll with no visual cue"
  severity: minor
  test: 7
  artifacts: [src/components/layouts/AIChatWidget/a2ui/catalog.tsx, src/components/ui/table.tsx]
  missing: []

## Mocked browser run (2026-12-07)

`src/e2e/ai-chat-a2ui.e2e.spec.ts`, Chromium, 7/7 pass. Auth, REST and the chat endpoint are mocked and the chat replies replay the golden SSE fixtures. This covers the client side only. The live parts of tests 1-6 (real model, real writes, server TTL, ChatLog) stay pending.

- Test 1 (client side): table renders under the markdown answer with fixture values, no 24-hex ids, no console errors.
- Test 2 (client side): Confirm and Cancel send `userAction` with `context: {fingerprint}` only and `messages: []`, with no tool name or args. The card shows Confirmed or Cancelled and both buttons disable.
- Test 3 (client side): a card past `expiresAt` has disabled buttons, and a forced click sends nothing.
- WR-03: a 200 JSON `AI_UNAVAILABLE` reply shows the action error text and re-enables Confirm.
- Test 5 (client side): a markdown-only answer renders bold and a list with no table and no console errors.
- Test 7: screenshots in light and dark mode; see the issue above.
- Pre-existing, not Phase 5: React warns `Invalid DOM property stroke-width` from RoleBasedDashboard StatsCard; the spec ignores it.
