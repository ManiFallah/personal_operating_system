# Contributing to Personal OS

Thank you for helping improve Personal OS. Issues and pull requests may be written in Persian or English.

## Development

Follow the [README](README.md#quick-start) to install the pinned pnpm version, start PostgreSQL, apply migrations and create your local owner account. Use sample data only in a disposable workspace. Never share `.env`, session cookies, database exports or real personal records.

Keep changes focused. Use the existing TypeScript style and shared Zod contracts in `packages/shared`. UI changes should work in Persian and English, RTL and LTR, and with both supported calendars. Date values crossing the API boundary must retain their UTC semantics.

## Verification

```sh
pnpm db:generate
pnpm typecheck
pnpm --filter @personal-os/web test
pnpm build
```

For API changes, follow the isolated database instructions in the README and run `pnpm --filter @personal-os/api test`. `pnpm test` runs both test suites and requires `TEST_DATABASE_URL`. CI provisions its own database and runs all checks. Keep a production build separate from any running development server with `NEXT_BUILD_DIR=.next-build`.

Add meaningful regression coverage for behavior changes. Changes to authentication, account ownership, dates or migrations deserve particular care. Never point integration tests at the normal workspace database.

## Pull requests

Explain the problem, the resulting behavior, verification performed and any remaining limitations. Include screenshots for visual changes using synthetic data. Commit Prisma migrations with schema changes; do not rewrite migrations that may already have been applied. Do not include generated builds or unrelated formatting changes.

For security vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue. See the [code of conduct](CODE_OF_CONDUCT.md) for community expectations.

## Licensing

This project is distributed under the [MIT License](LICENSE). By submitting a contribution, you agree that it will be distributed under that license.
