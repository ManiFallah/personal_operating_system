# Personal-OS

A bilingual personal workspace for tasks, goals, and intentional planning, with a controlled psychedelic print identity.

[راهنمای فارسی](README.fa.md) · [Architecture](docs/architecture.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

![Personal OS dashboard with synthetic sample data](artifacts/dashboard-desktop.png)

Built with Next.js App Router, React, TypeScript, Express, PostgreSQL, Prisma and shared Zod contracts. Each account has an isolated personal workspace; trusted owners manage accounts and can impersonate an active user for support.

**Status:** working application under active development, with automated tests and historical manual verification. Public registration, email recovery and multi-process API deployment are not implemented. See the deployment notes below before hosting personal data.

## Quick start

Requires Node.js 22+, pnpm 10, and Docker Desktop with its Linux engine running. Run commands from the repository root:

```powershell
corepack enable
corepack prepare pnpm@10.12.1 --activate
pnpm install --frozen-lockfile
pnpm env:setup
docker compose up -d postgres
pnpm db:generate
pnpm db:migrate
pnpm owner:setup
pnpm dev
```

Open http://localhost:3000. The interactive owner command asks for email, display name and a password of at least 12 characters without echoing the password. The owner can create editor or owner accounts from `/admin/users`; generated accounts must change their temporary password on first login. Existing unowned records are adopted by the first owner. Optional sample data, only in an empty owner workspace: `pnpm db:seed`.

`pnpm env:setup` creates a root .env with a random session secret and preserves an existing .env. The API reads that file regardless of the command's working directory. The web app proxies /api/v1 to the API, keeping cookies same-origin. Set API_INTERNAL_URL in the web process environment if the API port changes; WEB_ORIGIN is the primary browser origin. For simultaneous localhost and LAN access, keep WEB_ORIGIN=http://localhost:3000 and set WEB_ALLOWED_ORIGINS=http://192.168.1.10:3000 in the root .env (additional exact origins are comma-separated). Origins must use HTTP(S), with no credentials, paths, queries or wildcards. Update the LAN entry when your IP changes, and restart the API after changing .env. Next.js allowedDevOrigins controls development assets; it does not configure Express mutation access. `localhost` is always allowed there, and any extra development host must be opted in through NEXT_ALLOWED_DEV_ORIGINS in the web process environment.

If Docker reports that the docker_engine named pipe is missing, start Docker Desktop and wait for its engine to finish starting, then rerun Compose. Generate Prisma before starting the API watcher on Windows to avoid a locked query-engine DLL.

## Workspace

- My day: real focus tasks, goal progress, deadlines and today's schedule.
- Inbox: search and filter by status, area and priority; create, edit, complete, archive and restore tasks.
- Goals: parent hierarchy, derived task progress and an explicit next action; cycle protection lives in the API.
- Timeline: daily scheduled work with times, duration and task context.
- Calendar: month, week and agenda views; distinguish deadlines and scheduled work. Schedule using the task form.
- Preferences: independent language and direction, Persian/Gregorian calendar, IANA timezone, first day of week, reduced motion and editable areas.

Dates are stored as UTC instants and shown in the saved timezone. The calendar picker uses the selected calendar. Nonexistent or ambiguous local times during daylight-saving transitions are rejected. Task/goal titles and area names support Persian and English, with fallback to the other language when empty.

## Structure

```text
apps/web/app/(workspace)/     protected routes
apps/web/components/         domain views, forms, layout and shared UI
apps/web/lib/                API client, translations and calendar utilities
apps/api/src/config/         environment and database
apps/api/src/middleware/     sessions, mutation protection and errors
apps/api/src/routes/         authenticated API endpoints
apps/api/src/services/       domain validation and serializers
apps/api/src/scripts/        owner setup, seed and Prisma wrapper
apps/api/prisma/             schema and versioned migrations
packages/shared/src/         domain contracts and runtime schemas
docs/                        architecture and verification notes
.github/                     CI and contribution templates
```

API: `/api/v1/auth/{csrf,login,me,logout,change-password}`, `/workspace`, `/tasks`, `/goals`, `/areas`, `/preferences`, `/events` and `/admin/users`. Mutations require an allowed Origin and X-CSRF-Token; sessions use HttpOnly same-site cookies persisted in PostgreSQL. Passwords use salted scrypt. Login is rate limited and every data lookup is scoped to the authenticated user. `/events` is an authenticated SSE stream with client polling fallback. `/api/v1/health` checks PostgreSQL; `/health` is process liveness.

Owner account operations include create, list, edit, activate/deactivate, reset password, delete and impersonate. A visible banner provides safe return from impersonation. Preferences includes an account-security password form. The last active owner is protected against concurrent demotions. User data is isolated by `ownerId`; impersonation is session-scoped and can be exited without a second login. Changes are broadcast after successful database commits so other open tabs update without a refresh.

## Validation

```powershell
pnpm typecheck
pnpm build
pnpm --filter @personal-os/web test
```

API integration tests need a separate migrated database whose name starts with personal_os_test. They refuse the normal workspace database. For the local Docker instance:

```powershell
docker exec personal-os-postgres createdb -U personal_os personal_os_test
$env:DATABASE_URL='postgresql://personal_os:personal_os@localhost:5432/personal_os_test?schema=public'
pnpm --filter @personal-os/api db:deploy
$env:TEST_DATABASE_URL=$env:DATABASE_URL
pnpm --filter @personal-os/api test
Remove-Item Env:DATABASE_URL
Remove-Item Env:TEST_DATABASE_URL
```

Tests cover sessions, CSRF/origin and token rotation, ownership, account lifecycle, forced password changes, impersonation/audit, live event isolation and reconnect, role changes, concurrent last-owner protection, deletion references, goal cycles/progress, preferences, Persian leap-year boundaries and timezone/DST behavior. See [implementation and validation status](docs/multi-user-status.md). Do not run a production build in the same .next directory as a live development server. For isolated verification on PowerShell: `$env:NEXT_BUILD_DIR='.next-build'; pnpm build; Remove-Item Env:NEXT_BUILD_DIR`.

GitHub Actions runs a locked dependency install, Prisma generation, migration deployment to a fresh test database, TypeScript checks, both test suites and a production build. Run `pnpm test` locally only after setting `TEST_DATABASE_URL` to a migrated isolated test database. `pnpm lint` currently runs TypeScript checks; it is not a separate formatting or ESLint check.

Production processes are `pnpm --filter @personal-os/api start` and `pnpm --filter @personal-os/web start` after building. Set NODE_ENV=production, a private strong database credential, a stable random SESSION_SECRET, WEB_ORIGIN to the HTTPS site and TRUST_PROXY=1 only behind a trusted single reverse proxy. Apply existing migrations with db:deploy. Deployment is outside this phase. Run one API process: realtime fan-out and login throttling currently use process-local memory. Multiple workers need a shared event bus and rate-limit store.

This phase excludes public registration, email recovery, recurring events, drag-and-drop scheduling, reviews and subareas.

## Repository notes

`.env` is git-ignored; only `.env.example` is committed. The Docker credentials, ports and origins in the example are local development defaults and must be replaced before any non-local deployment: a private database password, a fresh random `SESSION_SECRET` and an HTTPS `WEB_ORIGIN`. The `.validation/` reports are local agent output and stay untracked; `artifacts/dashboard-desktop.png` uses isolated sample data and is safe to commit.

Use pnpm as the single package manager; `pnpm-lock.yaml` is the canonical lockfile. Alternate npm lockfiles and generated output are excluded from Git.

## License

This project is distributed under the [MIT License](LICENSE).
