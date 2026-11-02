# Engineering

How airlock is built, and why it's built that way. For *what* we're building, start at
[Product › Overview](../product/01-overview.md). For getting a machine running, go to
[Development](development/readme.md). For what stands between the customer app and a
tester's phone, go to [UAT](uat-plan.md).

## The shape of it

Three apps and the code they share, in `codebase/`:

| Workspace | Stack | Role |
| --------- | ----- | ---- |
| `apps/api` | NestJS 12 (ESM) | Owns the database and every business rule. The only thing that touches Postgres. |
| `apps/admin` | Next.js 16 | Admin panel for Acme staff. Talks to the API through its own route handlers. |
| `apps/mobile` | Expo SDK 58 / React Native | Customer app, iOS + Android. |
| `packages/contracts` | zod | Request/response schemas and domain types shared by all three. |
| `packages/tsconfig` | — | Shared TypeScript configs. |

`prototype/` is a **frozen design reference**, not part of the build. It has its own
lockfile and never enters the monorepo's build graph. That isolation is structural: the
workspace root is `codebase/`, not the repo root, so no tool has to be told to avoid it.

### Why `packages/contracts` matters most

It is the one thing that stops the API's idea of an order drifting from the app's. A status
enum or a price field is defined once, validated at the API edge with that same definition,
and inferred as a type on both clients. Rules:

- **zod and nothing else.** No React, no framework imports, no Node built-ins — it has to
  bundle under Metro for the mobile app.
- **No shared UI package.** Sharing components between Next.js and React Native means
  `react-native-web`, which is a permanent tax for very little return here: the admin panel
  is Tailwind-on-web, the customer app is native. If shared visual language is wanted later,
  share *tokens* (plain constants), not components.

## 12-factor, honestly

| Factor | How | Where |
| ------ | --- | ----- |
| I Codebase | One repo, three deployables | `codebase/` |
| II Dependencies | pnpm workspaces, committed lockfile, `--frozen-lockfile` in Docker and CI | `pnpm-lock.yaml` |
| III Config | Env only. The API validates with zod at boot and **refuses to start** on bad config. Every variable is listed in `.env.example`. | `apps/api/src/config/env.ts` |
| IV Backing services | Postgres and SMTP are attached resources, addressed by URL | `compose.yaml` |
| V Build/release/run | `turbo build` builds; migrations are a separate `db:deploy`, never run on app boot; config arrives at `docker run` time | `apps/*/Dockerfile` |
| VI Processes | Stateless; no session or upload state on disk | — |
| VII Port binding | `PORT` from env, bound to `0.0.0.0` | `apps/api/src/main.ts` |
| VIII Concurrency | Separate API and admin processes, scaled independently | — |
| IX Disposability | `enableShutdownHooks()`, clean SIGTERM | `apps/api/src/main.ts` |
| X Dev/prod parity | Pinned Postgres major; the Dockerfile is the only path to production. **With two documented exceptions — see below.** | — |
| XI Logs | JSON to stdout via pino. No files, no rotation, no transports. | `apps/api/src/app.module.ts` |
| XII Admin processes | `db:migrate`, `db:deploy`, `db:studio` as one-off commands | root `package.json` |

### The two parity exceptions

Pretending to have parity you don't have is worse than naming the gap.

**1. The API and admin run natively in development, containerized in production.**
Bind-mounting source into containers on macOS is slow and makes hot reload unreliable, so
`pnpm dev` runs them on the host against containerized Postgres. Parity is held where it
matters: the Dockerfile is the *only* path to a production artifact, CI builds that image,
and `docker build` runs on every PR so the path can't rot.

**2. The mobile app is never containerized, and never will be.** iOS builds require
macOS and Xcode. Its parity mechanism is **EAS build profiles** (`apps/mobile/eas.json`)
instead: each environment is a declared, versioned profile, and builds run on reproducible
hosted infrastructure.

That second one has a consequence worth stating plainly: **React Native has no runtime
environment.** Anything the bundle needs is baked in at build time, so a mobile binary is
an environment-specific artifact — one build per environment, not one build reconfigured at
launch. This is a real departure from 12-factor's one-build-many-releases, and it is
unavoidable because app stores distribute binaries, not config. What we keep is the part
12-factor is actually after: each environment's config is declared in version control and
the build is reproducible. **Never put a secret in a bundle** — anything shipped to a
device is public, so all privileged work happens in the API.

### Next.js and the `NEXT_PUBLIC_` trap

`NEXT_PUBLIC_*` values are inlined at `next build`. Using them for anything
environment-specific would mean one image per environment, which breaks factor V. So:
the admin panel talks to the API through its own route handlers, the browser only ever
calls same-origin relative paths, and there is no public API URL at all. Keep
`NEXT_PUBLIC_*` for genuinely build-time constants (a release SHA, say) and nothing else.

**`rewrites()` is the same trap wearing a different hat, and it caught us.** The admin
proxied uploaded product photos with a `next.config.ts` rewrite whose destination read
`process.env.API_URL`. That looks like runtime config and is not: `rewrites()` is
evaluated during `next build`, and the resolved destination is written into
`routes-manifest.json`. Every image built on a laptop carried
`http://localhost:3001/media/products/:path*`, so in production every product photo
would have proxied to nothing inside the container.

It was found by grepping the build output for `localhost` before the first deployment,
which is worth doing again whenever a config value starts being read somewhere new:

```bash
grep -r 'localhost' apps/admin/.next/routes-manifest.json
```

The fix was to make the proxy a route handler
(`src/app/media/products/[...path]/route.ts`), which reads the variable per request —
the same shape the download proxy already used. The rule to carry forward: in
`next.config.ts`, treat *every* `process.env` read as build-time, because it is.

## Tooling decisions and their costs

Every one of these has a real downside. They're recorded with their reasoning in the
[decision log](../decision-log/2026-10-13-tooling-bootstrap.md).

- **asdf** pins Node and pnpm via `codebase/.tool-versions`. It cannot manage Xcode, the
  Android SDK, or a JDK — those are documented prerequisites, not repo-managed. Expo's
  cloud builds are what keep that gap from mattering.
- **pnpm with `nodeLinker: hoisted`.** Metro cannot follow pnpm's symlinked `node_modules`,
  so we hoist. The honest cost: we give up pnpm's strict dependency isolation, which is
  most of why people choose pnpm. A workspace can import something it never declared and
  it will work locally, then fail in Docker.
- **Turborepo** is a task runner first and a cache second. At three apps it roughly breaks
  even; it pays off as packages multiply. Its sharpest edge is that **any env var not
  declared in `turbo.json` is invisible to the cache hash** — forget one and you get a
  cached build carrying last week's config.
- **Expo over bare React Native.** `ios/` and `android/` are generated build output, not
  committed, so RN upgrades stop being merge exercises. The cost is a dependency on EAS, a
  paid service past its free tier. It is an off-ramp, not a one-way door: `expo prebuild`
  produces the native projects whenever we want them.
- **Prisma 7** changed substantially from older versions: no `url` in the schema (it lives
  in `prisma.config.ts`), a driver adapter on the client, and generated output is
  *TypeScript source* compiled with the app. It also needs glibc, so API images are
  Debian-slim, never Alpine.
- **Two linters.** `apps/api` uses oxlint (NestJS 12's default, type-aware, fast);
  `apps/admin` and `apps/mobile` use ESLint, because `eslint-config-next` and
  `eslint-config-expo` encode framework knowledge worth having. Each app keeps its
  framework's blessed config rather than us fighting defaults forever, and `pnpm lint`
  hides the difference. One ESLint major is pinned repo-wide.

## Things that will bite you

- **`node -v` disagrees with `.tool-versions`** → asdf's shims aren't first on your `PATH`.
  Nothing downstream is reproducible until that's fixed.
- **`Invalid hook call` with no useful stack trace** → two copies of React in one bundle.
  One React version is pinned for the whole workspace in `pnpm-workspace.yaml`, chosen by
  Expo because it's the least flexible consumer. Check with `pnpm why react`.
- **pnpm settings are read from `pnpm-workspace.yaml`, not `.npmrc`,** and *not* from the
  `pnpm` field in `package.json` (pnpm 12 ignores it entirely). A setting in the wrong file
  fails silently — which is how `nodeLinker: hoisted` can look applied while it isn't.
- **A new dependency with a postinstall script** needs `pnpm approve-builds <pkg>`, which
  writes to `allowBuilds` in `pnpm-workspace.yaml`. Installs fail hard until you do.
