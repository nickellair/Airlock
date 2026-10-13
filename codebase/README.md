# airlock

The airlock monorepo: three apps and the code they share. The product itself is
described in the wiki (`../wiki/`); how and why this repo is put together is in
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

Mailpit catches every email the API sends: <http://localhost:8025>. Nothing reaches a
real address from a dev machine.

## Two things to know

1. **Postgres is on port 5433**, not 5432 — an unrelated container on the original dev
   machine already held 5432.
2. **`pnpm dev` does not run the mobile app**, and `pnpm build` never builds it either.
   Native builds go through Expo and EAS, never through Turborepo. See the engineering
   wiki for why.
