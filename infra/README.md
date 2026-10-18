# Infrastructure

Azure resources for airlock, as Bicep. One file, one resource group per
environment.

## Why these choices

**Container Apps, not App Service or AKS.** The admin panel is used by about
three people in one timezone, so it is idle most of the day — Container Apps
scales to zero and costs nothing while it is. It also gives revisions and
traffic splitting, which is how a bad release gets rolled back in one
command rather than one rebuild.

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

az deployment group create \
  -g rg-airlock-dev \
  -f infra/main.bicep \
  -p infra/dev.bicepparam
```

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

## What is deliberately missing

The API, the database and the photo storage. They arrive in the next pass.
The registry and the Container Apps environment they need already exist
here, so adding them is additive — a second `containerApps` resource, a
`Microsoft.DBforPostgreSQL/flexibleServers`, and a storage account for
`MEDIA_ROOT`.

Note for whoever does that: uploaded product photos currently live on the
container filesystem, which Container Apps replaces on every revision. The
API needs a mounted volume or a Blob Storage adapter before anyone uploads
a photo they expect to keep. `PhotoStorage` is already a port for exactly
this reason.
