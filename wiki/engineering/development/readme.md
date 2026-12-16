# Development

Getting airlock running on a new machine, and the commands you'll use daily. For why
the stack is what it is, read [Engineering](../readme.md) first.

Everything below runs from `codebase/`.

## Prerequisites

Some tools are pinned by the repo. Some are not, and can't be.

| Tool | Managed by | Notes |
| ---- | ---------- | ----- |
| Node, pnpm | **asdf** (`codebase/.tool-versions`) | Never installed by hand |
| Docker + Compose | Docker Desktop | Postgres and Mailpit only |
| Xcode | App Store | iOS simulator builds. Multi-GB: start the download early |
| CocoaPods | Homebrew | Rarely touched; Expo generates the native projects |
| watchman | Homebrew (optional) | Better file watching for Metro on macOS |
| JDK + Android SDK | **not needed** | Android builds run on EAS, not locally |

asdf cannot manage Xcode or the Android toolchain: they're Apple- and Google-signed,
OS-coupled, and multi-gigabyte. Using Expo's cloud builds is what keeps that from being a
problem: you can ship Android without ever installing Java.

### Step 1: Make asdf actually work

This is the step people skip, and everything downstream silently breaks if it's wrong.
asdf must intercept `node`. Add to `~/.zshrc`, **before** anything that prepends Homebrew:

```sh
export PATH="${ASDF_DATA_DIR:-$HOME/.asdf}/shims:$PATH"
```

asdf 0.16+ is a Go rewrite: there is no `asdf.sh` to source, and `asdf local` is now
`asdf set`. Most blog posts you'll find describe the old bash version.

```sh
asdf plugin add nodejs
asdf plugin add pnpm
cd codebase && asdf install      # reads .tool-versions
```

**Verify: do not continue until this passes:**

```sh
which node        # must be under ~/.asdf/shims
cd codebase && node -v && pnpm -v
asdf current      # Source must be codebase/.tool-versions
```

If `which node` shows `/opt/homebrew/bin/node`, your `PATH` order is wrong.

### Step 2: Run it

```sh
cd codebase
cp .env.example .env
pnpm bootstrap     # install, start services, migrate, seed, build
pnpm dev
```

> **Seeding is broken until stage 0 lands.** The seed reads generated fixtures from
> `apps/api/prisma/seed-data/`, and the generator that wrote them was removed along with
> the original data. Until a synthetic generator replaces it, `pnpm bootstrap` stops at the
> seed step and the e2e suites that read fixtures cannot run. See
> [Model lab › Roadmap](../../model-lab/readme.md#roadmap).

Sign-in accounts never come from fixtures. Create one with
`ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter api admin:bootstrap`, then read sign-in
codes in Mailpit.

The admin panel is on <http://localhost:3000>, the API on <http://localhost:3001>, and
Mailpit's inbox on <http://localhost:8025>.

The customer app runs separately, because Expo takes over the terminal:

```sh
pnpm dev:mobile    # then press i for the iOS simulator
```

**Verify the whole stack:**

```sh
curl localhost:3001/healthz    # process is up
curl localhost:3001/readyz     # database reachable
pnpm check                     # lint, typecheck, test, build, version drift
```

## Daily commands

| Command | What it does |
| ------- | ------------ |
| `pnpm dev` | API + admin, with reload. Not the mobile app. |
| `pnpm dev:mobile` | Expo dev server |
| `pnpm check` | Exactly what CI runs |
| `pnpm services` / `services:down` | Postgres + Mailpit |
| `pnpm services:reset` | Wipe the database, re-migrate. Destroys local data. |
| `pnpm db:migrate` | Create + apply a migration after a schema edit |
| `pnpm db:studio` | Browse the data |
| `pnpm format` | Prettier over everything |

`pnpm check` is the one to run before pushing.

## How to…

**Add a dependency.** `pnpm --filter <api|admin|mobile> add <pkg>`, never bare `pnpm add`
inside an app folder. For mobile use `pnpm --filter mobile exec expo install <pkg>` so the
version matches the Expo SDK. If the install fails complaining about ignored build scripts,
run `pnpm approve-builds <pkg>`: check why it needs a postinstall first.

**Change the database.** Edit `apps/api/prisma/schema.prisma`, then `pnpm db:migrate`.
Commit the generated migration. Never edit a migration that's already been applied
elsewhere, and never run migrations on app boot: that's a release step.

**Add a shared type.** Put the zod schema in `packages/contracts/src/`, export it from
`index.ts`, then import `@app/contracts` from any app. Turborepo builds it first
automatically. Keep it zod-only: no React, no Node built-ins, or the mobile bundle breaks.

**Add a config variable.** Add it to the zod schema in `apps/api/src/config/env.ts`, to
`.env.example` with a comment, and to `turbo.json`'s `globalEnv` or the task's `env` if it
affects build output. Skip that last step and Turborepo will serve you a cached build with
the old value.

**Work on the assistant with no model at all.** With `AZURE_AI_ENDPOINT` unset, which is the
default, the assistant runs on a scripted model: it searches the client's range for whatever
was typed and shows what it finds. Unit and e2e tests use the same model with replies
queued by each test, so none of them need a model or a network.

**Evaluate the assistant against a model.** Not part of `pnpm check`. The only real adapter
today is Azure OpenAI, the cloud baseline; local runtimes are the
[model lab](../../model-lab/readme.md)'s next step. With a model deployed, `az login` as
someone who has been given access (see `infra/decision-log/2026-11-15-assistant-model.md`),
then from `codebase/`:

```bash
AZURE_AI_ENDPOINT=https://<name>.openai.azure.com/openai/v1/ \
AZURE_AI_DEPLOYMENT=<deployment> \
DATABASE_URL=... NODE_ENV=test pnpm --filter api assistant:eval
```

It puts the questions in `apps/api/test/assistant-eval.cases.ts` to the model three times
each and prints pass rates, how often a sentence had to be repaired or replaced, and
latency. Run it once per candidate deployment before choosing a model, and again whenever
the model or the prompt in `apps/api/src/assistant/system-prompt.ts` changes. It needs a
freshly seeded database.

It compares models. It does not prove that one client cannot see another's data, or that
no sentence states a figure: code holds both rules whatever the model does, and the
database suites (`assistant.e2e-spec.ts`, `assistant-lookups.e2e-spec.ts`) prove them
without Azure. A run where the model was unavailable is left out of the scores, and the
evaluation fails as inconclusive if more than one run in ten is.

**Build the mobile app.** `pnpm --filter mobile exec eas build --profile development`.
Profiles are in `apps/mobile/eas.json`. Its `EXPO_PUBLIC_API_URL` values are empty and must
be set to an API the phone can reach before any profile other than development is used.

## Troubleshooting

| Symptom | Cause |
| ------- | ----- |
| `node -v` ≠ `.tool-versions` | asdf shims not first on `PATH`. See Step 1. |
| `pnpm` fails outside `codebase/` | The global `~/.tool-versions` pins an older Node than pnpm 12 needs. Harmless: work inside `codebase/`. |
| `Invalid hook call`, no useful stack | Two copies of React. `pnpm why react` should show exactly one version. |
| `ERR_PNPM_IGNORED_BUILDS` | New dependency with a postinstall. `pnpm approve-builds <pkg>`. |
| A pnpm setting seems ignored | It's probably in the wrong file. pnpm 12 reads its settings from `pnpm-workspace.yaml` only: not `.npmrc`, not `package.json`. |
| API exits immediately | Config validation failed. The error names the variable. Compare against `.env.example`. |
| `Can't reach database server` | `pnpm services` and check `docker compose ps`. Postgres is on **5433**. |
| Port 5432 already allocated | Another project's Postgres container owns it. Ours is deliberately on 5433. |
| Stale types after a schema change | `pnpm db:generate`. |
| Metro resolution weirdness | Run `pnpm --filter mobile exec expo-doctor`: it checks monorepo and duplicate-dependency issues specifically. Don't hand-edit `metro.config.js`: Expo's default config already handles this monorepo. |
