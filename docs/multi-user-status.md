# Multi-user implementation status — 2026-10-30

The local phase is implemented. The existing visual identity and personal data remain in place.

## Account and workspace behavior

- Each account has its own tasks, goals, areas and preferences, scoped by `ownerId`.
- Editors access their own data. Owners manage accounts at `/admin/users`; owners enter another user's workspace through an explicit impersonation session.
- The impersonation banner identifies the current workspace and provides a return action. Account administration and password changes are blocked during impersonation.
- Owners create accounts, edit names/emails/roles, activate or disable accounts, reset temporary passwords, and permanently delete accounts with their personal data.
- Generated temporary passwords are displayed once after creation/reset. First login requires a different password before data APIs become available.
- Password changes and resets revoke other sessions. Disabling/deleting accounts revokes their sessions, including impersonation sessions involving that account. Each authenticated request checks the database account and authentication version.
- Current accounts cannot disable/delete/reset themselves through the admin endpoints. Changes that would remove the last active owner are rejected, including concurrent role changes.
- Task/goal/area creation, editing, archiving/restoration and permanent deletion use scoped APIs. Deleting an object clears links from surviving objects.
- Account actions and workspace mutations have an audit record with the real actor and the target account; passwords and personal content are excluded from audit entries.

## Live updates

`GET /api/v1/events` opens a private SSE stream. Successful writes notify only the affected workspace. Account administration notifications also reach active owners. The client fetches the current server state after an event, on reconnect, and when returning to the page.

EventSource retries automatically. While disconnected, polling runs every 10 seconds. Event IDs suppress repeated notifications. Login/logout/password changes and impersonation transitions are announced to other tabs through BroadcastChannel; no credentials or personal data are sent over that channel.

A reconnect reconciles the complete current workspace rather than replaying event history. Valid saves take precedence by database commit order; serializable goal-tree operations can return a conflict requiring retry.

The current broadcaster and login limiter are process-local. Run one API process for this phase. Multiple API workers require shared event delivery and a shared rate-limit store before deployment.

## Validation performed

- `pnpm typecheck` and an isolated `NEXT_BUILD_DIR=.next-build pnpm build` succeeded.
- Real PostgreSQL integration tests: 20 passing entries, including sessions, ownership, first-password gate, account lifecycle, impersonation/audit, SSE isolation/reconnection, preferences, deletion references, live role checks and concurrent last-owner protection.
- Frontend tests: 8 passed, covering CSRF rotation/retry limits, authorization failures, Persian calendar boundaries, timezone roundtrips and DST.
- Chrome runtime: authenticated dashboard and owner account-management page rendered, preferences and account-security forms opened, and no browser warnings/errors were captured.
- The owned API was restarted with an unsaved account form open. Live status reconnected automatically and the unsaved input remained present, confirming recovery without a page refresh.
- 86 text/source files were decoded with strict UTF-8 checks; no invalid sequences or replacement characters were found.

Integration writes used the isolated `personal_os_test` database. Browser checks used read-only navigation and unsaved input; no real account or workspace content was submitted or deleted.

## Running and reviewing

The local app runs with `pnpm dev` and PostgreSQL from `docker compose up -d postgres`. Review account controls at `/admin/users`. Password changes are under Preferences → Account security.

Migrations were applied to both the normal local database and the isolated test database. No deployment was performed. See the root README for setup, test commands and production environment requirements.
