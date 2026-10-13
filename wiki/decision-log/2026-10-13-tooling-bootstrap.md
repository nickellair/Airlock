# Tooling bootstrap for the three-app codebase

**Date:** 13 Oct 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

Set up `codebase/` as a monorepo for the three apps in the proposal — Customer App, Admin
Panel and the API behind them — with the toolchain pinned and 12-factor principles applied
from the first commit. These are engineering decisions, not client ones; they're recorded
here because several will be questioned later and the reasoning is worth keeping.

Full write-up: [Engineering](../engineering/readme.md).

## Decisions

### D1 · asdf pins Node and pnpm
- **Decision:** `codebase/.tool-versions` pins Node 24.21.0 (LTS) and pnpm 12.13.0. asdf
  manages nothing else.
- **Why:** asdf cannot manage Xcode, the Android SDK or a JDK. Trying to make it would add
  complexity for no gain; Expo's cloud builds remove the need for a local Android toolchain.
- **Found on setup:** asdf was installed but inert — its shims weren't on `PATH`, so `node`
  resolved to Homebrew's v26 while asdf reported v22. Every `.tool-versions` file was
  decorative. Fixed before anything else.
- **Status:** ✅ Agreed

### D2 · pnpm workspaces with `nodeLinker: hoisted`
- **Decision:** pnpm, hoisted linker, one lockfile.
- **Why:** Metro can't follow pnpm's symlinked `node_modules`, and hoisting is Expo's own
  documented remedy.
- **Cost, stated plainly:** hoisting discards the strict dependency isolation that is most
  of pnpm's value. A workspace can import an undeclared package and get away with it
  locally, then fail in Docker. npm workspaces would have given nearly the same behaviour
  with one less tool; pnpm was chosen for speed and lockfile quality.
- **Gotcha worth remembering:** pnpm 12 reads its settings **only** from
  `pnpm-workspace.yaml` — not `.npmrc`, and not the `pnpm` field in `package.json`. The
  linker setting appeared to be applied from `.npmrc` while it silently wasn't.
- **Status:** ✅ Agreed

### D3 · Expo, not bare React Native
- **Decision:** Expo SDK 57 with config-as-code (`app.config.ts`); `ios/` and `android/`
  are generated and gitignored. Builds via EAS profiles.
- **Why:** removes the biggest maintenance cost in React Native — native project files
  drifting and breaking on upgrade — and lets us ship Android without a local JDK or
  Android SDK, neither of which is installed.
- **Cost:** EAS is a paid service past its free tier. Mitigated by this being an off-ramp:
  `expo prebuild` generates the native projects whenever we want to own them.
- **Status:** ✅ Agreed

### D4 · Postgres + Prisma 7
- **Decision:** Postgres 18 in Compose, Prisma 7.10.0, migrations as a release-phase step
  (`db:deploy`), never on app boot.
- **Note:** Prisma's npm `latest` tag currently points at an `8.0.0-rc`, which is how we
  briefly ended up with a mismatched CLI and client. Both are pinned to 7.10.0 exactly.
- **Prisma 7 differs substantially** from older versions: no `url` in the schema, a driver
  adapter on the client, and generated output is TypeScript source compiled with the app.
  It needs glibc, so API images are Debian-slim, never Alpine.
- **Status:** ✅ Agreed

### D5 · Docker Compose covers backing services only
- **Decision:** Compose runs Postgres and Mailpit. The API and admin run natively in
  development and are containerized for CI and production via their own Dockerfiles.
- **Why:** bind-mounting source into containers on macOS is slow and breaks reliable hot
  reload. Parity is kept where it matters — the Dockerfile is the only path to production,
  and `docker build` runs on every PR so it can't rot.
- **Mailpit** means OTP emails are visible locally and no dev machine can mail a real Acme
  client.
- **Status:** ✅ Agreed

### D6 · The mobile app is a documented parity exception
- **Decision:** the customer app is never containerized and is excluded from the Turborepo
  build graph. Its environments are EAS build profiles.
- **Why:** iOS builds need macOS and Xcode. Further, React Native has no runtime
  environment, so a mobile binary is environment-specific by nature — one build per
  environment. This departs from 12-factor's one-build-many-releases and cannot be fixed,
  only documented.
- **Status:** ✅ Agreed

### D7 · No shared UI package across web and native
- **Decision:** `packages/contracts` shares zod schemas and types only. No shared React
  components.
- **Why:** sharing components between Next.js and React Native requires
  `react-native-web`, a permanent tax for very little return — the admin panel is
  Tailwind-on-web, the customer app is native. Share tokens later if wanted, not components.
- **Status:** ❌ Not doing (recorded so it isn't proposed again)

### D8 · Each app keeps its framework's linter
- **Decision:** oxlint for `apps/api` (NestJS 12's default), ESLint for `apps/admin` and
  `apps/mobile` (`eslint-config-next` / `eslint-config-expo`). One ESLint major pinned
  repo-wide. `pnpm lint` runs all of them.
- **Why:** two linters is a real readability cost, but fighting two framework defaults
  forever is a bigger one. Revisit if a third linter ever appears.
- **Status:** ✅ Agreed

### D9 · Turborepo remote caching stays off
- **Decision:** local cache only; CI will cache `.turbo` as a normal build artifact.
- **Why:** remote caching ships build artifacts for a closed B2B platform to a third party.
  That's Acme's call, not a dev convenience, and at three apps the CI win is small.
- **Status:** ❓ Needs clarification — ask Acme before enabling

## Open questions

- Staging and production API URLs in `apps/mobile/eas.json` are placeholders and must be
  filled in before those build profiles are used.
- Where staging/production secrets will live (hosting platform env config vs EAS secrets)
  is not yet decided.
- No CI pipeline exists yet. `pnpm check` is the single command it should run.

## Next steps

- Design the real data model from [Core concepts](../product/02-core-concepts.md); the
  current Prisma schema is a two-table placeholder that only proves migrations work.
- Set up CI running `pnpm check` plus `docker build` for both images.
- Decide the auth approach (invite-only, email OTP) before building endpoints.
