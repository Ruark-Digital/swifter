# Phase 05 Deferred Items

Out-of-scope issues found during execution. Not fixed by the plan that found them.

## From 05-01 (backend worktree `swifter-backend-mcp-a2ui`, branch `feat/a2ui-surfaces`)

- **Pre-existing test failure on origin/mcp (43e0a947):** `test/contract-attachments.test.js:278`
  "postFileUpload is sent as multipart/form-data with one file part per attachment" fails with
  `TypeError: Failed to parse body as FormData.` (undici `consumeBody`, Node v22.23.3). It fails on
  the untouched `origin/mcp` baseline before any 05-01 change (474/475 pass), so `npm test` exits 1
  and the chained smoke import is skipped. The smoke import passes when run on its own. Unrelated to
  A2UI; likely a node-fetch FormData vs Node 22 undici incompatibility in the test or upload client.
