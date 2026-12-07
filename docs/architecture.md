# Architecture

Personal OS is a pnpm monorepo containing a Next.js web application, an Express API and shared TypeScript/Zod contracts.

```mermaid
flowchart LR
  Browser[Browser] --> Web[Next.js web application]
  Web -->|same-origin /api/v1 proxy| API[Express API]
  API -->|Prisma: workspace data| DB[(PostgreSQL)]
  API -->|PostgreSQL session store| DB
  API -->|authenticated SSE| Browser
  Shared[Shared Zod contracts] -.-> Web
  Shared -.-> API
```

## Workspace packages

| Package | Responsibility |
| --- | --- |
| `apps/web` | Protected workspace routes, forms, bilingual interface, date rendering and API client |
| `apps/api` | Session authentication, account administration, ownership checks, validation and persistence |
| `packages/shared` | Shared domain types and runtime validation contracts |

The web server rewrites `/api/v1` requests to the internal API address. Browser requests retain a same-origin entry point. PostgreSQL persists users, tasks, goals, areas, preferences, sessions and audit records. Versioned Prisma migrations define database changes.

## Authentication and ownership

An owner provisions accounts; public registration and email recovery are absent. Passwords use salted scrypt. PostgreSQL-backed sessions use HttpOnly, SameSite cookies. Mutation protection checks an allowed Origin and a session CSRF token. Login throttling limits repeated attempts.

Workspace records belong to a user through `ownerId`. API routes scope queries to the effective authenticated user. Owners can manage accounts and impersonate users for support; this means owners are trusted administrators. The interface shows impersonation and offers a return action. Audit records capture administrative activity.

## Dates and live updates

The API stores instants in UTC; the web interface renders them using saved IANA timezone and calendar preferences. Language, direction and calendar are independent preferences. Date conversion rejects ambiguous and nonexistent local times at daylight-saving boundaries.

After successful commits, an authenticated server-sent event stream notifies the user's connected clients; polling provides a fallback. Live fan-out and login rate limits currently live in process memory. Deployment with multiple API processes requires shared implementations for both.

## Test boundaries

Frontend tests cover API client behavior and date utilities. API integration tests require `TEST_DATABASE_URL` with a database name beginning `personal_os_test`; they create synthetic accounts and clean up their records. CI uses a fresh PostgreSQL service. Historical manual verification lives in `docs/verification.md` and `docs/multi-user-status.md`; those reports describe the dates and environments listed, rather than certifying every later revision.
