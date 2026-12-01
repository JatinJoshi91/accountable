# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before saying a piece of work is done, and fix any failures. It runs the backend tests (pytest), the frontend typecheck and unit tests (Vitest), then the end-to-end tests (Playwright, which needs Google Chrome). It stops at the first suite that fails and exits non-zero. A test left with `.only` fails the run. The end-to-end tests run in parallel, each Playwright worker with its own backend, database and frontend (`e2e/servers.ts`), so a test may only rely on data it creates or on a reset in its own file.
