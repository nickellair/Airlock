# Infrastructure

Azure resources for airlock, as Bicep. One file, one resource group per
environment.

## Why these choices

**Container Apps, not App Service or AKS.** It runs a container with no
cluster to manage, and gives revisions and traffic splitting, which is how a
bad release gets rolled back in one command rather than one rebuild. It can
also scale to zero, which the admin panel did until December 2026: a panel
that took 30 seconds to wake after five idle minutes cost more in staff
patience than it saved, so both apps now keep one replica (see
[the decision log](decision-log/2026-12-10-admin-keeps-one-replica.md)).

**Managed identity, not registry passwords.** `adminUserEnabled` is off on
the registry. The pipeline pushes with its own Entra identity and the
container app pulls with a user-assigned one, so there is no credential in
a pipeline variable to leak or rotate.

**A user-assigned identity, not a system-assigned one.** The AcrPull role
assignment has to exist before the app first pulls its image. A
system-assigned identity does not exist until the app is created, so the
first deployment races itself and fails with `UNAUTHORIZED`. A
user-assigned identity can be created, granted, and only then used.

## The service connection

Azure DevOps → Project settings → Service connections → New service
connection → **Azure Resource Manager** → **Workload identity federation
(automatic)**, scoped to the resource group.

Workload identity federation rather than a service principal with a secret:
there is no credential to store, and none to rediscover the hard way when it
silently expires. Creating it automatically needs **Owner** on the
subscription; without that, whoever administers the subscription creates it
with the manual flow and hands you the name.

Give the connection **Contributor on the resource group**. It needs to do
two things and that one assignment covers both:

| What the pipeline does | Why Contributor |
| --- | --- |
| `az acr build` | Schedules an ACR Task, which needs `scheduleRun/action` and `listBuildSourceUploadUrl/action`. **AcrPush is not enough** — it is data-plane push and pull only, and the build fails with a 403. |
| `az containerapp update` | Writes a new revision to the container app. |

To go narrower later: **Container Registry Tasks Contributor** on the
registry, plus a role that can write the container app. Not worth it for a
first deployment.

One trap if someone hardens the registry afterwards: enabling ABAC
repository permissions removes ACR Tasks' default data-plane access to the
registry, and builds start failing. The registry this template creates does
not use ABAC.

## First run

The resource group is not in Bicep: creating it needs subscription scope,
and keeping the template at resource-group scope means nobody needs
subscription-level rights to deploy.

```bash
az login
az account set --subscription "<subscription>"

az group create -n rg-airlock-dev -l uaenorth

# The alert needs this. Without it the whole deployment fails with
# MissingSubscriptionRegistration, possibly after Postgres already exists.
#
# Already done on the current subscription (22 Oct 2026). It is listed because
# a new subscription starts with nothing registered, and because it needs
# subscription scope — resource-group Contributor cannot do it.
az provider register -n microsoft.insights --wait

# Three secrets, read from the environment. dev.bicepparam uses
# readEnvironmentVariable with no default, so a missing one fails at compile
# time rather than half-configuring a container app.
#
# Generate the Postgres password alphanumeric: it sits in the middle of a URL,
# and a '@' or ':' in it splits that URL in the wrong place.
export ACME_PG_PASSWORD=$(openssl rand -hex 24)
export ACME_AUTH_SECRET=$(openssl rand -base64 32)
export ACME_SMTP_URL='smtp://<login>%40smtp-brevo.com:<SMTP key>@smtp-relay.brevo.com:587'

az deployment group create \
  -g rg-airlock-dev \
  -f infra/main.bicep \
  -p infra/dev.bicepparam
```

Takes about ten minutes, most of it Postgres.

One caution: the template re-supplies the Postgres password on **every** run,
so a later deploy with a different `ACME_PG_PASSWORD` silently rotates the
database out from under the `DATABASE_URL` the pipeline holds. Keep one source
of truth for it — there is no technical guard.

Secrets live in a password manager rather than Key Vault for now. Adopt Key
Vault when there is a second environment, or when somebody outside engineering
needs to deploy; both make "three values in a shell" stop working.

The first deployment fails to start the admin container, and that is
expected: the registry is empty, so there is no `airlock-admin:latest` to pull.
The infrastructure is still created correctly. Run the pipeline once and the
app picks up its first real image.

To avoid that, push a placeholder first:

```bash
az acr import -n airlockdev \
  --source mcr.microsoft.com/k8se/quickstart:latest \
  --image airlock-admin:latest
```

## Migrations

`prisma migrate deploy` runs in the pipeline's **Migrate** stage, on the
hosted agent, between the image being built and anything being pointed at it.

It is not run from the deployed image, and it cannot be: the runtime stage of
`apps/api/Dockerfile` carries production dependencies only, so there is no
`prisma/` directory and no Prisma CLI in it. The agent already has the repo,
the CLI and `prisma.config.ts`, which tolerates a missing `.env` and falls
through to the ambient environment.

It reaches the database because the Postgres firewall carries the "allow Azure
services" rule and Microsoft-hosted agents have Azure IPs. **Narrowing that
rule breaks this stage.** The day Postgres goes private, a `migrate` target in
the Dockerfile run as a Container Apps Job becomes the right answer instead.

## Product photos

Photos live in a private blob container on the storage account this template
creates, written and read by the API's managed identity. Shared-key access is
off, so there is no connection string and no account key: `az storage blob ...`
against this account needs `--auth-mode login`, and a data-plane role of your
own. Control-plane Owner does not grant one.

The container is private and the API goes on serving the bytes through
`GET /media/products/*key`. That is deliberate — every `imageUrl` already in
the database is an API-relative path, so nothing needed rewriting, and no
public URL exists that could leak and could not be revoked. It costs one hop
per image, which the route's `immutable` caching makes a once-per-photo cost.

Until 26 Oct 2026 photos lived on the container filesystem. That was not merely
impermanent: with `maxReplicas: 2`, a photo uploaded through one replica was a
404 through the other. See
[the decision log](decision-log/2026-10-26-blob-storage.md).

## What is deliberately missing

**No CORS, and no WAF in front of the API.** Since 2 Nov 2026 the API has a
public FQDN so the customer app can reach it, and the three endpoints that take
no session are rate limited per IP. CORS was left out on purpose: a React
Native fetch is not browser-enforced and the API sets no cookies, so there is
nothing for it to permit. The first browser client that is not the admin will
need it. See
[the ingress entry](decision-log/2026-11-02-api-public-ingress.md).

**Verify `TRUST_PROXY_HOPS` after any ingress change.** The rate limits count
per IP, and Express only recovers the caller's address from `X-Forwarded-For`
if it is told how many hops to trust. Both failure modes are silent: too low
and every caller shares one budget, too high and a caller can forge an address.
Two callers on different addresses must throttle independently.
