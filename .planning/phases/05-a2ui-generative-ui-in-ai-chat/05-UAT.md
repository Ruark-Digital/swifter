---
status: testing
phase: 05-a2ui-generative-ui-in-ai-chat
source: [05-VERIFICATION.md]
started: 2026-12-07T13:35:16Z
updated: 2026-12-07T13:35:16Z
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
result: [pending]

### 8. Accept the pre-existing mcp test failure
expected: Accept 569/570 (test/contract-attachments.test.js multipart on Node 22, unchanged by Phase 5) with the override YAML in 05-VERIFICATION.md, or fix it.
result: [pending]

### 9. Sign off the five judgment-tier prohibitions
expected: Confirm the five prohibitions listed in 05-VERIFICATION.md (from 05-01, 05-03, 05-06, 05-07, 05-08) hold.
result: [pending]

## Summary

total: 9
passed: 0
issues: 0
pending: 9
skipped: 0
blocked: 0

## Gaps
