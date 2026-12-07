# Security policy

## Reporting a vulnerability

Do not post credentials, exploit details, personal records or database dumps in a public issue. Use the repository's **Security → Report a vulnerability** option if available. If private reporting is unavailable, contact the maintainer through a contact method on their GitHub profile and request a private channel before sharing details. Do not publish sensitive details while arranging contact.

Include the affected commit, impact, minimal reproduction with synthetic data, and any suggested mitigation. There is no guaranteed response time. Security fixes currently target the `main` branch; there are no supported versioned releases yet.

## Deployment boundaries

- Use a unique database password and a stable random session secret. Example and CI credentials are disposable local defaults.
- Serve the application over HTTPS and set the exact browser origin. Configure trusted proxy handling only for the actual deployment topology.
- Keep PostgreSQL on a private network. The included Docker Compose service is for local development and publishes port 5432.
- Keep runtime secrets outside Git and redact cookies, CSRF tokens, passwords and personal data from diagnostics.
- Run a single API process until rate limiting and live events have shared backing stores.
- Back up and test restoration before production migrations. Review dependency updates and run the full suite before deployment.

See [architecture](docs/architecture.md) and the README for account isolation and authentication behavior. These controls are not a claim of an independent security audit.
