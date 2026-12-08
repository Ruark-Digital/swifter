---
phase: 05-a2ui-generative-ui-in-ai-chat
plan: 09
subsystem: testing
tags: [a2ui, cross-repo, verification, vitest, node-test, golden-fixture, uat]

requires:
  - phase: 05-03
    provides: "ChatLog surfaces field and test:chat-log-surfaces suite (dev worktree)"
  - phase: 05-07
    provides: "FE confirm-card userAction flow and FE copy of confirm-card.golden.sse"
  - phase: 05-08
    provides: "Final mcp code on feat/a2ui-surfaces (portfolio dashboard builder), mcp golden fixtures"
provides:
  - "Cross-repo evidence that all three working copies are green on their final code"
  - "Wire fixtures identical: contract-list, confirm-card (raw bytes and git blob hashes match across FE and mcp)"
  - "No-new-package proof for FE, mcp and dev; userAction tool/args grep gate clean; main swifter-backend checkout still on dev"
  - "Five end-of-phase human checks for UAT"
affects: [phase-05-uat, gsd-ship]

actuals:
  tokens: 4500
  tasks: 2
  commits: 0
plan_head_before: 998394f8e804d93dd31c1c86885d91a9eec87b7f
plan_head_after: 998394f8e804d93dd31c1c86885d91a9eec87b7f

tech-stack:
  added: []
  patterns:
    - "Cross-repo wire contract check: CRLF-normalized diff of each golden fixture pair, backed by cmp and git blob hash equality"

key-files:
  created: []
  modified: []

key-decisions:
  - "Known pre-existing gate failures were classified, not patched: the mcp multipart test (Node 22 undici, untouched test file, fails on origin/mcp) and the ESLint no-constant-condition / react-refresh items. Feature code was not changed in a verification plan."
  - "No per-task commits: both tasks are read-only verification with no file changes. The only commit for this plan is this SUMMARY (docs)."

patterns-established:
  - "Classify a red gate by isolating it: rerun with only the known rules disabled or the known test excluded, and show the remainder is clean"

requirements-completed: [GENUI-01, GENUI-02, GENUI-03, GENUI-04, GENUI-05]

coverage:
  - id: D1
    description: "Full mcp suite on final feat/a2ui-surfaces code: 561 pass / 1 known pre-existing fail; all 87 a2ui tests pass; smoke import exits 0"
    requirement: GENUI-05
    verification:
      - kind: unit
        ref: "node --test test/a2ui-*.test.js (mcp worktree) - 87/87"
        status: pass
      - kind: other
        ref: "node --input-type=module smoke import of constants, VENDOR_TOOLS, chatRouter, server-logic (exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "dev ChatLog surfaces suite 10/10 and dev tsc 0 errors (baseline 0)"
    requirement: GENUI-05
    verification:
      - kind: unit
        ref: "npm --prefix swifter-backend-dev-chatlog run test:chat-log-surfaces - 10/10"
        status: pass
      - kind: other
        ref: "npx --no-install tsc --noEmit -p tsconfig.json (TypeScript 5.8.3, 0 error lines)"
        status: pass
    human_judgment: false
  - id: D3
    description: "FE phase Vitest suites (33 files, 355 tests) and tsc gate pass on final code"
    requirement: GENUI-01
    verification:
      - kind: unit
        ref: "pnpm exec vitest run src/components/layouts/AIChatWidget src/lib/__tests__ src/App.test.tsx - 33 files, 355 passed"
        status: pass
      - kind: other
        ref: "pnpm exec tsc -p tsconfig.app.json --noEmit (TypeScript 5.9.3, 0 output lines)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Wire fixtures identical across repos: contract-list, confirm-card"
    requirement: GENUI-03
    verification:
      - kind: other
        ref: "diff <(tr -d '\\r' < mcp/contract-list.golden.sse) <(tr -d '\\r' < fe/contract-list.golden.sse) and same for confirm-card (exit 0); cmp identical; git blob b6c627b12fb1 / 94101a449619 on both sides"
        status: pass
    human_judgment: false
  - id: D5
    description: "No new package in FE, mcp or dev; no raw-HTML/eval path in a2ui FE sources; userAction never reads tool name/args; main swifter-backend checkout on dev"
    requirement: GENUI-04
    verification:
      - kind: other
        ref: "git diff --quiet c753a28f8 -- package.json pnpm-lock.yaml; mcp/dev lockfile diffs vs merge-base (exit 0)"
        status: pass
      - kind: other
        ref: "! grep -rnE 'dangerouslySetInnerHTML|innerHTML|eval\\(|new Function' src/components/layouts/AIChatWidget/a2ui (exit 0)"
        status: pass
      - kind: other
        ref: "! grep -nE 'userAction[^;]*\\.(toolName|tool_name|args|arguments|params)\\b' chatRouter.js && main checkout branch == dev (exit 0)"
        status: pass
    human_judgment: false
  - id: D6
    description: "ESLint on the phase's FE files is clean apart from known items (1 no-constant-condition moved verbatim from App.tsx, 8 react-refresh warnings in catalog.tsx)"
    requirement: GENUI-04
    verification:
      - kind: other
        ref: "pnpm exec eslint ... --max-warnings 0 (exit 1, known items only); same command with no-constant-condition and react-refresh/only-export-components off (exit 0)"
        status: unknown
    human_judgment: true
    rationale: "The gate as written exits 1 on known lint items. A human decides whether to accept them or fix them before /gsd-ship."
  - id: D7
    description: "Live end-to-end behavior: contract table, confirm/cancel card, expiry, dashboards, markdown fallback and ChatLog persistence on a running stack"
    requirement: GENUI-03
    verification: []
    human_judgment: true
    rationale: "Needs a running mcp chat service with OPENROUTER_API_KEY, a signed-in user and a deployed dev API. Visual look was deferred to UAT (ui.safety-gate override)."

duration: 5min
completed: 2026-12-07
status: complete
---

# Phase 5 Plan 09: Cross-repo verification Summary

**All three working copies pass on their final code. The only red results are known items that existed before this plan and are classified below. The two shared wire fixtures (contract-list, confirm-card) are byte-identical across the FE and mcp repos. No package entered any repo, no raw-HTML or eval path exists in the a2ui renderer, and the userAction route never reads a tool name or arguments from the client.**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-12-07T12:48:10Z
- **Completed:** 2026-12-07T12:53:24Z
- **Tasks:** 2/2
- **Files modified:** 0 (verification only; this SUMMARY is the only new file)

## Working copies verified

| Copy | Path | Branch | HEAD |
|------|------|--------|------|
| FE | `swifter/.claude/worktrees/epic-heyrovsky-350ae9` | feat/epic-heyrovsky-350ae9 | 998394f8e |
| mcp | `swifter-backend-mcp-a2ui` | feat/a2ui-surfaces | 1fefb311 (merge-base with origin/mcp 43e0a947) |
| dev | `swifter-backend-dev-chatlog` | feat/chatlog-surfaces | ab82bd0c (merge-base with origin/dev 8d103565) |
| main backend | `swifter-backend` | **dev** (verified, clean, untouched) | 05d27ff8 |

All three working trees were clean before and after. Nothing was pushed.

## Test totals

| Repo | Suite | Result | Baseline |
|------|-------|--------|----------|
| mcp | `npm test` (full) | 562 tests: **561 pass / 1 fail** (known, exit 1) | 05-01 baseline 474 pass / 1 fail. 561 = 474 + 87 new (21 from 05-01, 25 from 05-04, 18 from 05-06, 23 from 05-08) |
| mcp | `node --test test/a2ui-*.test.js` | **87/87 pass** | - |
| mcp | smoke import (run on its own) | exit 0 | - |
| dev | `npm run test:chat-log-surfaces` | **10/10 pass** | 05-03: 10/10 |
| dev | `tsc --noEmit -p tsconfig.json` | 0 errors (TS 5.8.3) | 05-03: 0 |
| FE | `vitest run src/components/layouts/AIChatWidget src/lib/__tests__ src/App.test.tsx` | **33 files, 355/355 pass**, no FAIL | 05-07: 33 files, 355 |
| FE | `tsc -p tsconfig.app.json --noEmit` | 0 output lines (TS 5.9.3) | 05-07: 0 |
| FE | ESLint on phase files | 1 error + 8 warnings, all known (exit 1) | 05-07: same |

## Gate results

### Task 1: Backend gates

| # | Gate | Exit | Result |
|---|------|------|--------|
| 1 | `npm --prefix swifter-backend-mcp-a2ui test` | 1 | **Known item, not new.** Only failure: `test/contract-attachments.test.js:278` "postFileUpload is sent as multipart/form-data with one file part per attachment", `TypeError: Failed to parse body as FormData` (undici, Node v22.23.3). The test file is unchanged from origin/mcp (`git diff --quiet 43e0a947 -- test/contract-attachments.test.js` exit 0). The phase diff touches no attachment or upload code. It also fails on untouched origin/mcp (05-01 baseline, deferred-items.md). The `&&`-chained smoke import was run separately: exit 0. |
| 2 | `npm --prefix swifter-backend-dev-chatlog run test:chat-log-surfaces` | 0 | PASS: 10 tests, 0 fail |
| 3 | dev `tsc --version` and no tsc error line mentions ChatLog | 0 | PASS: 0 error lines in total |
| 4 | mcp package.json, package-lock.json, pnpm-lock.yaml vs merge-base with origin/mcp; dev lockfiles vs merge-base with origin/dev | 0 | PASS. Dev package.json differs only by the `test:chat-log-surfaces` script and its entry in the `test` chain (05-03). No dependency changed. |
| 5 | `! grep -nE "userAction[^;]*\.(toolName\|tool_name\|args\|arguments\|params)\b" chatRouter.js` and main checkout on `dev` | 0 | PASS. `parseUserAction` reads only `action.name`, `action.surfaceId` and `action.context.fingerprint`. The tool name comes from `runPendingAction`'s outcome (line 586). |

### Task 2: FE gates

| # | Gate | Exit | Result |
|---|------|------|--------|
| 1 | Vitest phase suites | 0 | PASS: 33 files, 355 tests, 0 FAIL lines |
| 2 | tsc gate (App.tsx, chatUserAction, parseMcpStream, AIChatWidget) | 0 | PASS: tsc printed nothing |
| 3 | `eslint src/lib/parseMcpStream.ts src/lib/chatUserAction.ts src/components/layouts/AIChatWidget/a2ui --max-warnings 0` | 1 | **Known items, not new.** (a) `parseMcpStream.ts:35` `no-constant-condition` on `while (true)`. The loop moved verbatim from App.tsx in 05-02, and the phase-base `App.tsx` (c753a28f8) reports the same error at line 201. (b) 8 `react-refresh/only-export-components` warnings in `a2ui/catalog.tsx`, introduced by 05-05 and already recorded in 05-07. They affect Vite fast refresh only, not runtime behavior. Isolation: the same command with only those two rules turned off exits 0, so these are the only findings. |
| 4 | CRLF-normalized diff of contract-list and confirm-card fixtures, mcp vs FE | 0 | **PASS: wire fixtures identical: contract-list, confirm-card.** They are also identical before normalization (`cmp`, sha256 7aa71a0c... / 8bc373f4..., no CR bytes), and the committed git blob hashes are the same in both repos (contract-list `b6c627b12fb1`, confirm-card `94101a449619`). |
| 5 | FE package.json and pnpm-lock.yaml unchanged since c753a28f8, and no `dangerouslySetInnerHTML\|innerHTML\|eval(\|new Function` in non-test a2ui sources | 0 | PASS. No `@a2ui` reference in the manifest or lockfile. |

## Requirement evidence (GENUI-01..05)

| Req | Automated evidence (passing in this run) | Earlier SUMMARY tests | Human check |
|-----|------------------------------------------|-----------------------|-------------|
| GENUI-01 a2ui SSE event, rendered under markdown from the shadcn catalog | mcp a2ui 87/87 (a2ui-surfaces, a2ui-stream); FE 355/355 (contractListSurface, parseMcpStream); contract-list fixture identical across repos | 05-01 D1/D4, 05-02 D1, 05-05 | UAT 1 |
| GENUI-02 deterministic per-tool builders (contract list, portfolio dashboard), no model-authored JSON | mcp a2ui-surfaces, a2ui-dashboard, a2ui-dashboard-stream (inside 87/87) | 05-01 D2/D3, 05-08 | UAT 1, UAT 4 |
| GENUI-03 Confirm/Cancel card, fingerprint-only userAction, server runs the stored call | mcp a2ui-write-gate, a2ui-confirm-card, a2ui-user-action (adversarial matrix) inside 87/87; FE confirmCard, chatUserAction, confirmCardWidget inside 355/355; confirm-card fixture identical; userAction tool/args grep gate clean | 05-04, 05-06, 05-07 | UAT 2, UAT 3 |
| GENUI-04 fail-safe rendering, no raw HTML or script | FE A2uiSurface, surfaceStore, resolvePointer inside 355/355; raw-HTML/eval grep gate clean; no `@a2ui/react` or other package added | 05-05, 05-02 D (malformed payloads ignored) | UAT 5 |
| GENUI-05 surfaces logged in ChatLog; BE and FE tests | mcp a2ui-chatlog inside 87/87; dev test:chat-log-surfaces 10/10, tsc 0; FE Vitest 355/355 | 05-01 D5, 05-03 D1/D2 | UAT 5 (ChatLog entry on deployed dev API) |

ROADMAP criteria 1-5 map to UAT 1, 2 (with 3), 5, 4 (catalog-only, covered by the automated A2uiSurface tests and the raw-HTML gate) and 5 respectively.

## Human checks for end-of-phase UAT

Not performed here (autonomous plan, `human_verify_mode` end-of-phase). Needs `OPENROUTER_API_KEY` for the mcp chat service.

1. **Contract table.** Run the mcp worktree's chat service with OPENROUTER_API_KEY set and point the FE chat origin at it (the FE derives the chat URL from the VITE_API_BASE_URL origin). Sign in as a contract manager with AI chat enabled and ask "show my contracts". Expected: a contracts table card appears under the markdown answer, and titles, numbers, statuses, vendors, values and terms match the Contracts page (ROADMAP criterion 1).
2. **Confirm/Cancel.** Ask the assistant to perform a gated write on a test contract (for example approve a test invoice). Expected: a "Confirm: ..." card shows the values and Confirm/Cancel. Click Cancel: "Cancelled. Nothing was changed." appears, the badge reads Cancelled, and the record is unchanged. Repeat and click Confirm: "Done: ..." appears once, the record changed exactly once, and the buttons stay disabled (ROADMAP criterion 2).
3. **Expiry.** Leave a fresh confirm card for more than 5 minutes, then look at it and click Confirm if it is still enabled. Expected: the buttons are disabled, or the server answers "This confirmation has expired or was already used." and nothing runs. Also check that typing "yes" to a fresh confirmation still works.
4. **Dashboards.** Ask "show the invoice status dashboard" and "show the portfolio cards". Expected: dashboard cards appear; the invoice-status card has a bar chart and a table; every number matches the dashboard page and the assistant's text (GENUI-02).
5. **Markdown fallback and ChatLog.** Normal markdown answers (for example "what can you do?") still render with no surface and no console errors. After a surface turn, the chat log entry on the dev API (once 05-03 is deployed) has a `surfaces` summary with no table rows in it (ROADMAP criteria 3 and 5).

Also at UAT: the visual look of the card and table inside the chat bubble (the wave 1 `ui.safety-gate` override; the user skipped UI-SPEC for this phase).

## Task Commits

No per-task commits. Both tasks are read-only verification and changed no files in any of the three copies, so there was nothing to commit. Measured: `git rev-list --count 998394f8e..HEAD` = 0 at SUMMARY write time.

**Plan metadata:** the `docs(05-09)` commit of this SUMMARY (FE repo) is the plan's only commit.

## Files Created/Modified

- `.planning/phases/05-a2ui-generative-ui-in-ai-chat/05-09-SUMMARY.md`: this file (FE repo)

No source, test, fixture, manifest or lockfile changed in the FE, mcp or dev copies. STATE.md and ROADMAP.md were not touched. The existing uncommitted STATE.md, config.json, state.json and milestone.lock were not staged.

## Decisions Made

See key-decisions. In short: known red items were classified with isolation evidence rather than patched, and no empty per-task commits were made.

## Deviations from Plan

**1. [Plan instruction vs dispatch instruction] Known red gates classified, not fixed**
- **Found during:** Task 1 gate 1 and Task 2 gate 3
- **Issue:** The plan says to fix any failing gate at its root. Two gates exit non-zero for reasons that existed before this plan. The dispatch said to classify these known items and not patch feature code.
- **Action:** Each item was isolated: the mcp failure is one unchanged test that also fails on origin/mcp, and the smoke import passes on its own. With only the two known rules turned off, ESLint exits 0. No code was changed.
- **Impact:** Each of these gates exits non-zero as written. No new defect was found.

**2. [Observation] Cross-repo `<automated>` commands**
- Several plan commands target the backend worktrees by absolute path (`npm --prefix`, `cd`, `git -C`). The executor's step 0c guard would treat these as relocations outside the FE worktree. They are deliberate here: they point at the separate mcp and dev repos the plan verifies, not at the FE main checkout, so they were run as written.

**Total deviations:** 0 auto-fixed. 1 classification, 1 observation. **Impact:** none on code.

## Issues Encountered

- mcp `npm test` exits 1 because of the known Node 22 multipart test (see deferred-items.md, 05-01). It is not caused by this phase.
- The dev worktree's aggregate `npm test` would stop at `test:auth` without a `.env`, so the plan's dedicated `test:chat-log-surfaces` script was used. It is environmental and existed before this phase.
- The FE ESLint gate exits 1 on the known `no-constant-condition` (from the App.tsx extraction) and the 8 catalog.tsx `react-refresh` warnings. Before `/gsd-ship`, decide whether to accept them or fix them. An eslint-disable comment on the loop, or splitting the catalog's non-component exports into their own module, would clear them. Neither was done here because this plan only verifies.

## Known Stubs

None.

## User Setup Required

`OPENROUTER_API_KEY` is needed only to run the five human checks above (`user_setup` in the plan). The key comes from the existing swifter-backend mcp deployment environment or from OpenRouter dashboard -> Keys. No USER-SETUP.md was generated because the key already exists in the deployment environment.

## Next Phase Readiness

- Phase 5 is complete. The next steps are the end-of-phase UAT (five checks above plus the visual look), then `/gsd-ship` per repo: FE -> `fix/phase2-bug-fixes`, `feat/a2ui-surfaces` -> `mcp`, `feat/chatlog-surfaces` -> `dev`. Ship ChatLog before or together with mcp.
- Open choice before ship: the known ESLint items.

## Self-Check: PASSED

- FOUND: both fixture pairs on disk (FE `src/components/layouts/AIChatWidget/__tests__/fixtures/*.golden.sse`, mcp `test/fixtures/a2ui/*.golden.sse`)
- FOUND: plan ledger base 998394f8e is HEAD (0 task commits, as expected for a verification plan with no file changes)
- All 10 `<automated>` gates were run, and their exit codes are recorded above. 8 exit 0 and 2 exit 1, both on known items with isolation evidence.
- Main swifter-backend checkout is on `dev` with a clean tree. The mcp and dev worktrees are clean.

---
*Phase: 05-a2ui-generative-ui-in-ai-chat*
*Completed: 2026-12-07*
