---
name: zip-update workflow pattern
description: Recurring pattern where the user drops a "changed files" zip and says only "Update" — how to handle it.
---

The user periodically attaches a zip of changed source files (e.g. `*-changed-files_*.zip`) with the single instruction "Update". Treat this as: extract to `/tmp`, diff every file against the live equivalent, and only apply genuine deltas.

**Why:** these zips often contain a mix of real feature additions and purely cosmetic/no-op changes (e.g. reordered code blocks, identical files re-exported from the same source). Applying everything verbatim risks introducing noisy diffs or overwriting unrelated concurrent work.

**How to apply:**
- Diff file-by-file; explicitly skip files that are identical or only reordered with no behavior change.
- For genuinely new features (new DB tables/columns, new routes, new pages), apply schema first, then storage layer, then routes, then frontend wiring (nav/routing), matching the project's existing layered structure.
- New npm dependencies referenced by copied files (e.g. `nodemailer`) must be installed via the package-management tool, never hand-edited into `package.json`.
- After applying, restart the workflow, confirm DB migrations ran cleanly (check `\d` on new tables/columns), and run an end-to-end test (via the testing skill) covering the new feature before considering the update done.
