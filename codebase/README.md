# airlock

The airlock monorepo: three apps and the code they share. How and why this repo is put together is in
[`../wiki/engineering/readme.md`](../wiki/engineering/readme.md), and the full setup
runbook is in
[`../wiki/engineering/development/readme.md`](../wiki/engineering/development/readme.md).

| Path                 | What it is                                            |
| -------------------- | ----------------------------------------------------- |
| `apps/api`           | NestJS API. Owns the database and all business rules. |
| `apps/admin`         | Next.js admin panel for Acme staff.                     |
| `apps/mobile`        | Expo / React Native customer app (iOS + Android).     |
| `packages/contracts` | zod schemas and types shared by all three.            |
| `packages/tsconfig`  | Shared TypeScript configs.                            |

## First run

```bash
cd codebase
cp .env.example .env
pnpm bootstrap     # install, start Postgres + Mailpit, migrate, build
pnpm dev           # API on :3001, admin on :3000
```

`pnpm dev:mobile` starts the customer app separately, because Expo takes over the
terminal with its own interface.

Node and pnpm are pinned in `.tool-versions` and managed by asdf — you do not pick
versions by hand. If `node -v` disagrees with that file, fix your asdf setup before
anything else.

### Just the customer app

The customer app runs the whole demo on its own. `EXPO_PUBLIC_AUTH_MODE` defaults to
`dev`, which signs in on any six digits and serves every screen from fixtures, so there
is no API to start, no database to seed and no Docker to install.

```bash
cd codebase
pnpm install
pnpm dev:mobile
```

Scan the QR code with Expo Go, then sign in with any email address and any six digits.

No `.env` is needed for this. Expo reads `apps/mobile/.env`, not `codebase/.env`, and
the defaults in `apps/mobile/app.config.ts` are already the demo ones. `pnpm dev:mobile`
builds `packages/contracts` on the way through, which the app imports by its built
entry point, so there is no separate build step to remember.

### Pointing the customer app at a running API

Start the API with `pnpm dev`, then start Expo from its own directory:

```bash
cd apps/mobile
EXPO_PUBLIC_AUTH_MODE=api EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3001 npx expo start --lan
```

Two things differ from the demo command. A phone cannot reach `localhost`, so the app
needs the machine's LAN address. And the variables go on the Expo command rather than
in front of `pnpm dev:mobile`, because Turborepo defaults to strict environment mode
and passes through only the variables `turbo.json` names. Running Expo directly skips
Turborepo, so if you have never run `pnpm dev:mobile`, run `pnpm build` once first to
produce `packages/contracts/dist`.

Sign-in sends a real code in this mode. "Where email goes" below says where to read it.

## Everyday commands

| Command                                | What it does                                                    |
| -------------------------------------- | --------------------------------------------------------------- |
| `pnpm dev`                             | API + admin, with reload                                        |
| `pnpm dev:mobile`                      | Expo dev server for the customer app                            |
| `pnpm check`                           | Everything CI runs: lint, typecheck, test, build, version drift |
| `pnpm services` / `pnpm services:down` | Postgres + Mailpit up / down                                    |
| `pnpm services:reset`                  | Wipe the database and re-migrate                                |
| `pnpm db:migrate`                      | Create and apply a migration                                    |
| `pnpm db:studio`                       | Browse the database                                             |
| `pnpm format`                          | Format everything                                               |

## Where email goes

With no `SMTP_URL` set, which is what `.env.example` gives you, the API prints each
message to its own log rather than sending it. A sign-in code shows up in the `pnpm dev`
output.

To read messages as mail instead, point the API at the Mailpit container that
`pnpm services` already starts, and open <http://localhost:8026>:

```bash
SMTP_URL=smtp://localhost:1026
```

Set that yourself rather than uncommenting the `SMTP_URL` line in `.env.example`. That
one is the Brevo relay and it sends for real, to whatever address you signed in as.
Mailpit is the only local setting that cannot leave the machine.

## Two things to know

1. **Postgres is on port 5434**, not 5432, and Mailpit is on 1026 and 8026. Each is off
   its default so this project never collides with another one's containers, and can
   never be pointed at another project's database by accident.
2. **`pnpm dev` does not run the mobile app**, and `pnpm build` never builds it either.
   Native builds go through Expo and EAS, never through Turborepo. See the engineering
   wiki for why.
