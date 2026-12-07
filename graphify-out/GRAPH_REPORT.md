# ????? ?????? ????? ? Personal-OS (? ?????? ????)

> Graphify 0.9.97 ? ????? ?????? AST ??? ?? ???? ?? ? ???? ????? ????. ?????? ???? API key? ? ??? ????? ?????? ???? ???????? SQL ?? ?? ??????? `tree_sitter_sql` ???? ?????.

# Graph Report - Personal OS (2026-12-07)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 539 nodes · 1167 edges · 24 communities (18 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20

## God Nodes (most connected - your core abstractions)
1. `useWorkspace()` - 33 edges
2. `react` - 20 edges
3. `getText()` - 19 edges
4. `express` - 19 edges
5. `HttpError` - 18 edges
6. `TaskEditor()` - 18 edges
7. `CalendarView()` - 16 edges
8. `formatDate()` - 14 edges
9. `db` - 14 edges
10. `TimelineView()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `WorkspaceContext` --references--> `User`  [EXTRACTED]
  apps/web/components/workspace-provider.tsx → packages/shared/src/index.ts
- `typescript@5.7.2` --declares--> `typescript`  [EXTRACTED]
  packages/shared/package.json → apps/api/package.json
- `WorkspaceContext` --references--> `UserPreferences`  [EXTRACTED]
  apps/web/components/workspace-provider.tsx → packages/shared/src/index.ts
- `WorkspaceContext` --references--> `Workspace`  [EXTRACTED]
  apps/web/components/workspace-provider.tsx → packages/shared/src/index.ts
- `CalendarView()` --calls--> `getText()`  [EXTRACTED]
  apps/web/components/calendar/calendar-view.tsx → packages/shared/src/index.ts

## Import Cycles
- None detected.

## Communities (24 total, 6 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (63): createApp(), PgStore, sessionPool, sessionStore, db, allowedWebOrigins, env, schema (+55 more)

### Community 1 - "Community 1"
Cohesion: 0.11
Nodes (53): LoginPage(), AccountForm, blank, UsersPage(), Page(), Page(), Page(), WorkspaceLayout() (+45 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (26): supertest@^7.1.0, hashPassword(), scrypt, verifyPassword(), aborts, address, app, ids (+18 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (41): @personal-os/shared@workspace:*, @types/node@22.10.2, @personal-os/shared, @types/node, dependencies, @fontsource/ibm-plex-sans@^5.1.1, @fontsource/vazirmatn@^5.1.1, @internationalized/date@^3.8.0 (+33 more)

### Community 4 - "Community 4"
Cohesion: 0.08
Nodes (33): metadata, RootLayout(), Context, empty, Phase, SessionResult, WorkspaceContext, WorkspaceProvider() (+25 more)

### Community 5 - "Community 5"
Cohesion: 0.05
Nodes (38): concurrency, cancel-in-progress, group, DATABASE_URL, NEXT_TELEMETRY_DISABLED, POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER (+30 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (30): compilerOptions, declaration, module, moduleResolution, outDir, rootDir, extends, include (+22 more)

### Community 7 - "Community 7"
Cohesion: 0.08
Nodes (23): description, engines, node, pnpm, name, deepmerge-ts@<8.0.0, postcss@<8.5.18, packageManager (+15 more)

### Community 8 - "Community 8"
Cohesion: 0.14
Nodes (19): devDependencies, prisma@^6.1.0, tsx@^4.19.2, @types/connect-pg-simple@^7.0.3, @types/express@^5.0.0, @types/express-session@^1.18.1, @types/pg@^8.11.10, @types/supertest@^6.0.3 (+11 more)

### Community 9 - "Community 9"
Cohesion: 0.11
Nodes (18): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, container_name (+10 more)

### Community 10 - "Community 10"
Cohesion: 0.13
Nodes (16): typescript@5.7.2, typescript, typescript@5.7.2, dependencies, zod@^4.6.7, devDependencies, typescript@5.7.2, exports (+8 more)

### Community 11 - "Community 11"
Cohesion: 0.14
Nodes (14): dependencies, connect-pg-simple@^10.0.0, express@^5.1.0, express-rate-limit@^7.5.0, helmet@^8.0.0, @inquirer/prompts@^7.2.1, pg@^8.13.1, @prisma/client@^6.1.0 (+6 more)

### Community 12 - "Community 12"
Cohesion: 0.17
Nodes (11): description, label, value, body, attributes, id, type, validations (+3 more)

### Community 13 - "Community 13"
Cohesion: 0.18
Nodes (11): scripts, build, db:deploy, db:seed, dev, owner:setup, prisma:generate, prisma:migrate (+3 more)

### Community 14 - "Community 14"
Cohesion: 0.18
Nodes (10): dependency-type, development-dependencies, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 15 - "Community 15"
Cohesion: 0.18
Nodes (10): description, label, body, attributes, id, type, validations, description (+2 more)

### Community 16 - "Community 16"
Cohesion: 0.22
Nodes (8): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, moduleResolution, noUncheckedIndexedAccess, skipLibCheck, strict, target

### Community 18 - "Community 18"
Cohesion: 0.40
Nodes (4): express-session@^1.18.1, express-session, SessionData, express-session

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `typescript` connect `Community 10` to `Community 8`, `Community 3`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06163401815575729 - nodes in this community are weakly interconnected._
- **Why does `express` connect `Community 0` to `Community 8`, `Community 2`, `Community 11`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.1106783511846803 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Community 1` to `Community 3`, `Community 4`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.06312292358803986 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.06155632984901278 - nodes in this community are weakly interconnected._