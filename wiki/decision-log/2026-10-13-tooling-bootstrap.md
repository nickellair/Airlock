# Tooling bootstrap for the three-app codebase

**Date:** 13 Oct 2026

## Summary

`codebase/` was set up as a monorepo for the three apps: the customer app, the admin panel
and the API behind them. The toolchain is pinned and 12-factor principles apply from the
first commit. Several of these choices look questionable from outside, so the reasoning is
kept here.

Full write-up: [Engineering](../engineering/readme.md).

## Decisions

### D1 · asdf pins Node and pnpm
- **Decision:** `codebase/.tool-versions` pins Node 24.21.0 (LTS) and pnpm 12.13.0. asdf
  manages nothing else.
- **Why:** asdf cannot manage Xcode, the Android SDK or a JDK. Making it try would add
  complexity for no gain, and Expo's cloud builds remove the need for a local Android
  toolchain.
- **Found on setup:** asdf was installed but inert. Its shims were not on `PATH`, so `node`
  resolved to Homebrew's v26 while asdf reported v22, and every `.tool-versions` file was
  decorative. This was fixed before anything else.
- **Status:** ✅ Agreed

### D2 · pnpm workspaces with `nodeLinker: hoisted`
- **Decision:** pnpm, hoisted linker, one lockfile.
- **Why:** Metro cannot follow pnpm's symlinked `node_modules`, and hoisting is Expo's own
  documented remedy.
- **Cost, stated plainly:** hoisting discards the strict dependency isolation that is most
  of pnpm's value. A workspace can import an undeclared package and get away with it
  locally, then fail in Docker. npm workspaces would have behaved almost the same with one
  less tool; pnpm was chosen for speed and lockfile quality.
- **Gotcha worth remembering:** pnpm 12 reads its settings **only** from
  `pnpm-workspace.yaml`. It ignores `.npmrc` and the `pnpm` field in `package.json`. The
  linker setting looked applied from `.npmrc` while it silently was not.
- **Status:** ✅ Agreed

### D3 · Expo, not bare React Native
- **Decision:** Expo with config as code (`app.config.ts`). `ios/` and `android/` are
  generated and gitignored. Builds go through EAS profiles.
- **Why:** it removes the biggest maintenance cost in React Native, native project files
  drifting and breaking on upgrade, and it ships Android without a local JDK or Android SDK.
- **Cost:** EAS is a paid service past its free tier. This is an off-ramp, not a lock:
  `expo prebuild` generates the native projects whenever they are wanted locally.
- **Status:** ✅ Agreed. The SDK moved from 57 to 58 on 27 Oct 2026
  ([SDK 58 entry](2026-10-27-expo-sdk-58.md)).

### D4 · Postgres and Prisma 7
- **Decision:** Postgres 18 in Compose, Prisma 7.10.0, and migrations as a release step
  (`db:deploy`), never on app boot.
- **Note:** Prisma's npm `latest` tag pointed at an `8.0.0-rc` at the time, which is how the
  CLI and client briefly mismatched. Both are pinned to 7.10.0 exactly.
- **Prisma 7 differs substantially** from older versions: no `url` in the schema, a driver
  adapter on the client, and generated output that is TypeScript source compiled with the
  app. It needs glibc, so API images are Debian slim, never Alpine.
- **Status:** ✅ Agreed

### D5 · Docker Compose covers backing services only
- **Decision:** Compose runs Postgres and Mailpit. The API and admin run natively in
  development and are containerised for CI and production through their own Dockerfiles.
- **Why:** bind-mounting source into containers on macOS is slow and breaks hot reload.
  Parity is kept where it matters: the Dockerfile is the only path to production, and
  `docker build` runs on every PR so it cannot rot.
- **Mailpit** shows sign-in emails locally, and it means no development machine can send
  mail to a real address.
- **Status:** ✅ Agreed

### D6 · The mobile app is a documented parity exception
- **Decision:** the customer app is never containerised and is left out of the Turborepo
  build graph. Its environments are EAS build profiles.
- **Why:** iOS builds need macOS and Xcode. React Native also has no runtime environment, so
  a mobile binary is specific to its environment: one build per environment. That departs
  from 12-factor's one build, many releases, and it can only be documented, not fixed.
- **Status:** ✅ Agreed

### D7 · No shared UI package across web and native
- **Decision:** `packages/contracts` shares zod schemas and types only. No shared React
  components.
- **Why:** sharing components between Next.js and React Native needs `react-native-web`, a
  permanent tax for very little return. The admin panel is Tailwind on the web and the
  customer app is native. Share tokens later if wanted, not components.
- **Status:** ❌ Not doing (recorded so it is not proposed again)

### D8 · Each app keeps its framework's linter
- **Decision:** oxlint for `apps/api` (the NestJS 12 default), ESLint for `apps/admin` and
  `apps/mobile` (`eslint-config-next` and `eslint-config-expo`). One ESLint major is pinned
  across the repo, and `pnpm lint` runs all of them.
- **Why:** two linters cost some readability, but fighting two framework defaults forever
  costs more. Revisit if a third linter ever appears.
- **Status:** ✅ Agreed

### D9 · Turborepo remote caching stays off
- **Decision:** local cache only. CI caches `.turbo` as a normal build artifact.
- **Why:** remote caching ships build artifacts to a third party. For a platform meant to
  run with no outbound network ([16 Dec 2026](2026-12-16-local-first-and-domain-packs.md),
  D1), that is the wrong default, and at three apps the CI gain is small.
- **Status:** ✅ Agreed

## Open questions

- Where staging and production secrets live (hosting environment config or EAS secrets) is
  not decided.
- The API URLs in `apps/mobile/eas.json` are empty and must be set before those build
  profiles are used.
