// airlock — Azure infrastructure.
//
// Deployed into an existing resource group:
//   az deployment group create -g <rg> -f infra/main.bicep -p infra/<env>.bicepparam
//
// What this creates, and why each piece is here:
//
//   Container Registry      the only path to production is an image, so
//                           something has to hold them
//   Log Analytics           Container Apps requires a workspace; it is also
//                           the only place container stdout ends up, and the
//                           API logs JSON to stdout by design (12-factor XI)
//   Container Apps Env      the shared network and logging boundary the apps
//                           run inside
//   Container App: admin    the Next server, external ingress
//   Container App: api      the Nest server, *internal* ingress — nothing in a
//                           browser ever reaches it, so it is not on the
//                           internet at all
//   Postgres Flexible       the database the API reads and writes
//   Alert + action group    an error in the API reaches a human
//   Storage account         a private blob container holding product photos
//
// Photos moved off the container filesystem in the 26 Oct pass. They had to:
// the filesystem is replaced on every revision, and with maxReplicas 2 a photo
// uploaded through one replica was a 404 through the other. The API still
// serves the bytes, so no `Product.imageUrl` in the database changed. See
// infra/decision-log/2026-10-26-blob-storage.md.

@description('Short environment name, used in resource names. e.g. dev, staging, prod')
@allowed(['dev', 'staging', 'prod'])
param environmentName string

@description('Azure region. Container Apps is not available everywhere.')
param location string = resourceGroup().location

@description('Image tag to deploy. The pipeline passes the build id.')
param adminImageTag string = 'latest'

@description('Image tag for the API. The pipeline passes the same build id.')
param apiImageTag string = 'latest'

// The model deployments behind the Acme Assistant. `name` is both the model
// and the deployment name, and `capacity` is in thousands of tokens per
// minute. Empty, which is the default, creates no AI resource at all and
// leaves the assistant answering "unavailable".
@description('Model deployments for the Acme Assistant, each { name, version, capacity }. Empty creates none.')
param assistantModels array = []

@description('Which of assistantModels the API calls. Defaults to the first.')
param assistantDeployment string = ''

// Key access is switched off on the AI account, and Owner on the subscription
// carries no data access, so without this nobody but the API can call the
// model. Leave empty once a model has been chosen.
@description('Object id of an engineer (a user, not a group or service principal) who runs the assistant evaluation from their own machine. Emptying it later does not remove the role assignment; see the decision log.')
param assistantEvaluatorPrincipalId string = ''

@description('Postgres administrator login. Not an Azure-reserved name.')
param postgresAdminLogin string = 'airlockadmin'

@description('Postgres SKU. Burstable B1ms is the floor and cannot scale to zero.')
param postgresSkuName string = 'Standard_B1ms'

@description('Storage in GB. 32 is the minimum and it can never be reduced.')
param postgresStorageGB int = 32

@description('Where API error alerts go. Azure emails a confirmation first.')
param alertEmail string

/**
 * Set false to deploy everything except the alert.
 *
 * Registered on this subscription as of 22 Oct 2026, so leave it true here.
 * The switch exists for a *new* subscription: the alert needs
 * `microsoft.insights` registered at subscription scope, and without it the
 * whole deployment fails with MissingSubscriptionRegistration — possibly after
 * Postgres already exists, which is a partial deploy somebody then has to
 * reason about.
 *
 *   az provider register -n microsoft.insights --wait
 *
 * Registration needs subscription scope; resource-group Contributor cannot do
 * it, which is also why the pipeline cannot.
 */
param enableAlerts bool = true

/**
 * Overrides the admin's API base URL.
 *
 * Empty means the API's internal FQDN over https. The internal name is two
 * labels deep (`<app>.internal.<domain>`), so a single-label wildcard
 * certificate would not cover it and Node's fetch would throw
 * UNABLE_TO_VERIFY_LEAF_SIGNATURE. If that happens, set this to the same host
 * over `http://` — ingress already allows it, and the traffic never leaves the
 * environment's internal network.
 */
param adminApiUrlOverride string = ''

@secure()
@minLength(16)
@description('Postgres administrator password. Generate it alphanumeric — see the note on databaseUrl.')
param postgresAdminPassword string

@secure()
@minLength(16)
@description('Keys the sign-in codes. The API refuses to boot on the development default.')
param authSecret string

@secure()
@description('SMTP URL. The API refuses to boot in production without it.')
param smtpUrl string

// Registry names allow only lowercase alphanumerics, so they cannot carry a
// hyphen like every other name here.
var prefix = 'airlock${environmentName}'
var registryName = prefix
var logsName = 'log-airlock-${environmentName}'
var environmentResourceName = 'cae-airlock-${environmentName}'
var adminAppName = 'ca-airlock-admin-${environmentName}'
var apiAppName = 'ca-airlock-api-${environmentName}'
var apiIdentityName = 'id-airlock-api-${environmentName}'
var postgresName = 'psql-airlock-${environmentName}'
var databaseName = 'airlock'
/**
 * Storage account names are globally unique, 3-24 characters, lowercase
 * alphanumeric only — no hyphens. The suffix is derived from the resource
 * group, so it is stable across redeploys but unlikely to collide with
 * somebody else's account, which a bare `stairlockdev` very well might.
 */
var storageName = 'st${prefix}${take(uniqueString(resourceGroup().id), 6)}'
var photoContainerName = 'product-photos'

// The AI account's name is also its subdomain, which Entra sign-in requires
// and which has to be unique across Azure, hence the suffix.
var assistantEnabled = !empty(assistantModels)
var aiAccountName = 'ai-airlock-${environmentName}-${take(uniqueString(resourceGroup().id), 6)}'
var assistantEndpoint = 'https://${aiAccountName}.openai.azure.com/openai/v1/'
var assistantDeploymentName = empty(assistantDeployment) && assistantEnabled
  ? assistantModels[0].name
  : assistantDeployment

var actionGroupName = 'ag-airlock-${environmentName}'
var apiAlertName = 'alert-airlock-api-errors-${environmentName}'

var tags = {
  product: 'airlock'
  environment: environmentName
  managedBy: 'bicep'
}

/**
 * Both apps need the other's address, and neither may reference the other.
 *
 * The admin needs the API's FQDN for API_URL; the API needs the admin's for
 * the links inside invitation emails. Reading
 * `.properties.configuration.ingress.fqdn` in both directions is a circular
 * dependency and fails to compile (BCP079).
 *
 * Container Apps FQDNs are deterministic — `<app>.<domain>` when external and
 * `<app>.internal.<domain>` when not — and `defaultDomain` belongs to the
 * environment, which both apps already depend on. So both addresses are
 * derived from the environment and neither app refers to the other.
 *
 * THAT DETERMINISM IS WHY THE INGRESS FLIP WAS NEVER ONE LINE. The API used
 * to be `<app>.internal.<domain>`, and flipping `external` without changing
 * this line would have left the admin pointed at a name that no longer
 * resolves. The admin would have started failing every read, in a deployment
 * whose only intended change was to let a phone in.
 */
var defaultDomain = containerEnvironment.properties.defaultDomain
var apiFqdn = '${apiAppName}.${defaultDomain}'
var adminExternalUrl = 'https://${adminAppName}.${defaultDomain}'
var apiBaseUrl = empty(adminApiUrlOverride) ? 'https://${apiFqdn}' : adminApiUrlOverride

/**
 * The password is percent-encoded because it sits in the middle of a URL.
 *
 * An unencoded `@`, `:` or `/` splits the URL in the wrong place and the
 * failure presents as an unreachable host rather than a bad password.
 * Generating it alphanumeric (`openssl rand -hex 24`) sidesteps this entirely,
 * and also sidesteps @nestjs/config's expandVariables reading a `$` as a
 * reference to another variable.
 *
 * `sslmode=verify-full`, not `require`, and the difference is not cosmetic.
 * node-postgres currently treats `require` as an alias for `verify-full`, but
 * warns at boot that a future major version will adopt libpq semantics — under
 * which `require` encrypts without verifying the certificate or the hostname.
 * Written as `require` the connection is strong today and would silently
 * weaken on a dependency upgrade. Naming verify-full pins the behaviour we
 * actually want. Azure's chain roots in DigiCert Global Root G2, which Node
 * already trusts, so this needs no CA bundle.
 */
var databaseUrl = 'postgresql://${postgresAdminLogin}:${uriComponent(postgresAdminPassword)}@${postgres.properties.fullyQualifiedDomainName}:5432/${databaseName}?sslmode=verify-full&schema=public'

resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: registryName
  location: location
  tags: tags
  sku: {
    // Basic is enough for three images and one consumer. Premium buys
    // geo-replication and private endpoints, neither of which Acme needs yet.
    name: 'Basic'
  }
  properties: {
    // The pipeline and the container app both authenticate with Entra
    // identities, so there is no admin password to leak or rotate.
    adminUserEnabled: false
  }
}

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: logsName
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    // Long enough to investigate last week's incident, short enough not to
    // become a storage bill nobody reviews.
    retentionInDays: 30
  }
}

resource containerEnvironment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: environmentResourceName
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

/**
 * The identity the admin container uses to pull its own image.
 *
 * A user-assigned identity rather than a system-assigned one, because the
 * role assignment below has to exist *before* the container app first tries
 * to pull — and a system-assigned identity does not exist until the app is
 * created, which is a chicken and egg that shows up as a failed first
 * deployment.
 */
resource adminIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-airlock-admin-${environmentName}'
  location: location
  tags: tags
}

@description('Built-in AcrPull role. Lets the app pull, and nothing else.')
var acrPullRoleId = '7f951dda-4ed3-4680-a7ca-43fe172d538d'

resource adminCanPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, adminIdentity.id, acrPullRoleId)
  scope: registry
  properties: {
    principalId: adminIdentity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions',
      acrPullRoleId
    )
  }
}

/**
 * The API's own identity, deliberately not the admin's.
 *
 * Reusing `id-airlock-admin-*` would pull images perfectly well. It is rejected
 * because this is the identity that will later hold Key Vault and Blob grants,
 * and one shared identity means the **admin container inherits every grant the
 * API needs** — the Next server would be able to read AUTH_SECRET and SMTP_URL
 * itself. Identities are free; a privilege leak is not.
 *
 * Renaming the admin's identity into something shared is worse again: a rename
 * is a destroy and recreate, which means a new principalId, a new role
 * assignment, and an admin that cannot pull until the grant propagates.
 */
resource apiIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: apiIdentityName
  location: location
  tags: tags
}

resource apiCanPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, apiIdentity.id, acrPullRoleId)
  scope: registry
  properties: {
    principalId: apiIdentity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions',
      acrPullRoleId
    )
  }
}

/**
 * Where product photos live.
 *
 * Shared-key access is switched off, so the account cannot be used with a
 * connection string or an account key at all — the API's managed identity is
 * the only way in. Worth knowing before reaching for the portal or the CLI:
 * `az storage blob ...` against this account needs `--auth-mode login`, and
 * the signed-in user needs a data-plane role of their own. Control-plane
 * Owner does not grant it.
 */
resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  tags: tags
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: storage
  name: 'default'
}

/** Private. The API reads the bytes and serves them; nothing else may. */
resource photoContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: photoContainerName
  properties: {
    publicAccess: 'None'
  }
}

var blobDataContributorRoleId = 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'

/**
 * Scoped to the container, not the account.
 *
 * This is the third role assignment in this template, which is why it is still
 * deployed by a human with Owner: Contributor has
 * `Microsoft.Authorization/*\/Write` in its notActions and cannot create any
 * of them.
 */
resource apiCanWritePhotos 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(photoContainer.id, apiIdentity.id, blobDataContributorRoleId)
  scope: photoContainer
  properties: {
    principalId: apiIdentity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions',
      blobDataContributorRoleId
    )
  }
}

/**
 * The model behind the Acme Assistant.
 *
 * Created only when assistantModels names at least one model. That is not
 * caution for its own sake: a model deployment fails outright on a
 * subscription with no quota for it, and a Free Trial subscription may have
 * none, so an unconditional resource here would fail every deployment of
 * this template, the database and the API included.
 *
 * `disableLocalAuth: true` is written as a literal on purpose. Microsoft's own
 * sample binds it to a parameter named allowKeys, which reads the wrong way
 * round and leaves keys enabled. There is no key here to leak because there
 * is no key: the API signs in with its managed identity.
 *
 * In the same region as everything else. Where a request is *processed* is
 * decided by the deployment's GlobalStandard SKU, which may be any Azure
 * region; data at rest stays here.
 */
resource aiAccount 'Microsoft.CognitiveServices/accounts@2025-06-01' = if (assistantEnabled) {
  name: aiAccountName
  location: location
  tags: tags
  kind: 'AIServices'
  sku: { name: 'S0' }
  properties: {
    customSubDomainName: aiAccountName
    disableLocalAuth: true
    publicNetworkAccess: 'Enabled'
  }
}

/**
 * One deployment per candidate model, so the evaluation can be run against
 * each before one is chosen, and choosing is a change to assistantDeployment
 * and nothing else.
 *
 * One at a time: Azure refuses concurrent writes to deployments of one
 * account. Versions are pinned and never upgraded automatically, because a
 * model that changes underneath the assistant changes what it says to
 * clients, and that should be a decision somebody made.
 */
@batchSize(1)
resource aiDeployments 'Microsoft.CognitiveServices/accounts/deployments@2025-06-01' = [
  for model in assistantModels: {
    parent: aiAccount
    name: model.name
    sku: { name: 'GlobalStandard', capacity: model.capacity }
    properties: {
      model: { format: 'OpenAI', name: model.name, version: model.version }
      versionUpgradeOption: 'NoAutoUpgrade'
    }
  }
]

// Cognitive Services OpenAI User: calling a deployed model and nothing else.
// It cannot list keys, create deployments or change the account.
var openAiUserRoleId = '00000000-0000-0000-0000-000000000000'

/**
 * The fourth role assignment in this template, and the same reason a human
 * with Owner deploys it: Contributor cannot create one.
 */
resource apiCanCallModel 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (assistantEnabled) {
  name: guid(resourceGroup().id, aiAccountName, apiIdentity.id, openAiUserRoleId)
  scope: aiAccount
  properties: {
    principalId: apiIdentity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions',
      openAiUserRoleId
    )
  }
}

resource evaluatorCanCallModel 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (assistantEnabled && !empty(assistantEvaluatorPrincipalId)) {
  name: guid(resourceGroup().id, aiAccountName, assistantEvaluatorPrincipalId, openAiUserRoleId)
  scope: aiAccount
  properties: {
    principalId: assistantEvaluatorPrincipalId
    principalType: 'User'
    roleDefinitionId: subscriptionResourceId(
      'Microsoft.Authorization/roleDefinitions',
      openAiUserRoleId
    )
  }
}

/**
 * What the API is told about the model, or nothing.
 *
 * Plain values, like MEDIA_BLOB_URL: neither is a secret. With no model
 * these are absent, and the API answers "unavailable" for the assistant
 * while everything else works.
 */
var assistantEnv = assistantEnabled
  ? [
      { name: 'AZURE_AI_ENDPOINT', value: assistantEndpoint }
      { name: 'AZURE_AI_DEPLOYMENT', value: assistantDeploymentName }
    ]
  : []

/**
 * Postgres 18, matching compose.yaml exactly.
 *
 * Public network access, which is a forced choice rather than a preference:
 * the Container Apps environment has no VNet, `vnetConfiguration` is immutable
 * after creation, and private access would mean destroying and recreating the
 * environment and the admin app — changing the admin's URL — to avoid one
 * firewall rule. Recorded in the decision log; not re-litigated here.
 *
 * Two things that bite later: `storageSizeGB` can never be *decreased*, and a
 * server stopped to save money auto-starts again after seven days.
 */
resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2025-08-01' = {
  name: postgresName
  location: location
  tags: tags
  sku: {
    name: postgresSkuName
    tier: 'Burstable'
  }
  properties: {
    version: '18'
    administratorLogin: postgresAdminLogin
    administratorLoginPassword: postgresAdminPassword
    storage: {
      storageSizeGB: postgresStorageGB
      autoGrow: 'Enabled'
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: { mode: 'Disabled' }
    network: { publicNetworkAccess: 'Enabled' }
    authConfig: {
      passwordAuth: 'Enabled'
      activeDirectoryAuth: 'Disabled'
    }
  }
}

resource database 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2025-08-01' = {
  parent: postgres
  name: databaseName
  properties: {
    charset: 'UTF8'
    collation: 'en_US.utf8'
  }
}

/**
 * The "allow Azure services" rule. 0.0.0.0-0.0.0.0 is the magic range.
 *
 * It covers two callers whose addresses cannot be listed: the Container App,
 * because a Consumption environment's outbound IPs are not contractually
 * stable, and the Microsoft-hosted pipeline agent that runs the migrations.
 * Narrowing this to the environment's static IP would quietly break the
 * Migrate stage.
 *
 * `dependsOn` the database because Flexible Server refuses concurrent child
 * operations and fails intermittently without it.
 */
resource allowAzureServices 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2025-08-01' = {
  parent: postgres
  name: 'AllowAllAzureServicesAndResourcesWithinAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
  dependsOn: [database]
}

resource admin 'Microsoft.App/containerApps@2024-03-01' = {
  name: adminAppName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${adminIdentity.id}': {} }
  }
  // Without this the first revision races the role assignment and fails to
  // pull with an unhelpful "UNAUTHORIZED".
  dependsOn: [adminCanPull]
  properties: {
    managedEnvironmentId: containerEnvironment.id
    configuration: {
      ingress: {
        // The admin panel is reached from the internet by Acme staff. The API
        // will not be: it gets internal ingress when it lands.
        external: true
        targetPort: 3000
        transport: 'auto'
        // Container Apps terminates TLS and will not serve the app over
        // plain HTTP, which matters for a session cookie marked `secure`.
        allowInsecure: false
      }
      registries: [
        {
          server: registry.properties.loginServer
          identity: adminIdentity.id
        }
      ]
    }
    template: {
      containers: [
        {
          name: 'admin'
          image: '${registry.properties.loginServer}/airlock-admin:${adminImageTag}'
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: [
            { name: 'NODE_ENV', value: 'production' }
            // Read per request by lib/api/client.ts, never baked into the
            // image — see the note in apps/admin/next.config.ts. Points at the
            // API's internal name, which only resolves inside this
            // environment.
            { name: 'API_URL', value: apiBaseUrl }
          ]
          probes: [
            {
              type: 'Readiness'
              httpGet: { path: '/sign-in', port: 3000 }
              initialDelaySeconds: 5
              periodSeconds: 10
            }
          ]
        }
      ]
      scale: {
        /**
         * One, always, so the panel never freezes after a quiet spell.
         *
         * This was zero. Five minutes after the last request the replica was
         * removed, and the next click waited about 30 seconds while a new one
         * was placed, pulled and passed its readiness probe: measured at 28
         * and 32 seconds on 7 Dec 2026, against 0.2 seconds warm. Acme staff
         * step away between orders all day, so it happened up to eight times
         * a day and read as the panel hanging. See
         * infra/decision-log/2026-12-10-admin-keeps-one-replica.md.
         *
         * Do not set this back to zero to save money: the saving is a few
         * dollars a month, and the cost is the complaint that started this.
         */
        minReplicas: 1
        maxReplicas: 3
        rules: [
          {
            name: 'http'
            http: { metadata: { concurrentRequests: '40' } }
          }
        ]
      }
    }
  }
}

resource api 'Microsoft.App/containerApps@2024-03-01' = {
  name: apiAppName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${apiIdentity.id}': {} }
  }
  // The firewall rule must exist before the first replica tries to connect, or
  // the readiness probe fails for a reason that reads like a bad password.
  dependsOn: [apiCanPull, allowAzureServices, apiCanWritePhotos, apiCanCallModel, aiDeployments]
  properties: {
    managedEnvironmentId: containerEnvironment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        /**
         * External, so the customer app can reach it.
         *
         * This was internal until the mobile app needed it. React Native bakes
         * EXPO_PUBLIC_API_URL into its bundle at build time and a device has
         * nothing to resolve an `.internal.` name with, so there was no way to
         * ship a phone build without this. See the decision log entry for the
         * flip, which supersedes D1 of 2026-10-22.
         *
         * What had to land first, and did: per-IP rate limiting on the three
         * endpoints that take no session (see apps/api/src/auth/throttle.ts).
         * Those three are now the whole public attack surface; everything else
         * is behind SessionGuard, StaffGuard or ClientGuard.
         *
         * CORS is deliberately still absent. A React Native fetch is not
         * browser-enforced and the API sets no cookies, so there is nothing
         * for CORS to permit. Add it when a browser client exists, not before.
         */
        external: true
        targetPort: 3001
        transport: 'auto'
        /**
         * No plaintext, now that this is on the internet.
         *
         * It was permitted while ingress was internal, because the managed
         * certificate does not cover the two-label `.internal.` name and the
         * traffic never left the environment's own network. Neither is true
         * any more: the external FQDN is covered, and Android release builds
         * block cleartext by default, so a phone could not use http even if
         * this allowed it.
         */
        allowInsecure: false
      }
      registries: [
        {
          server: registry.properties.loginServer
          identity: apiIdentity.id
        }
      ]
      // Held as secrets rather than plain env so the values do not appear in
      // `az containerapp show`, the portal's environment-variable list, or
      // the revision's template.
      secrets: [
        { name: 'database-url', value: databaseUrl }
        { name: 'auth-secret', value: authSecret }
        { name: 'smtp-url', value: smtpUrl }
      ]
    }
    template: {
      containers: [
        {
          name: 'api'
          image: '${registry.properties.loginServer}/airlock-api:${apiImageTag}'
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: concat([
            // Must be production. pino-pretty is a devDependency and is absent
            // from the runtime image, so any other value makes logger
            // construction throw before the app can say why.
            { name: 'NODE_ENV', value: 'production' }
            { name: 'PORT', value: '3001' }
            { name: 'LOG_LEVEL', value: 'info' }
            /**
             * Photos go to the blob container, not the filesystem.
             *
             * MEDIA_ROOT is still set because it is the fallback the API uses
             * when MEDIA_BLOB_URL is absent, and somewhere writable matters if
             * that ever happens: the default `./media` resolves to
             * /app/apps/api/media, created by COPY and owned by root, which
             * the `node` user cannot mkdir into.
             */
            { name: 'MEDIA_BLOB_URL', value: '${storage.properties.primaryEndpoints.blob}${photoContainerName}' }
            { name: 'MEDIA_ROOT', value: '/tmp/acme-media' }
            /**
             * Which identity DefaultAzureCredential should present.
             *
             * A container app can have several user-assigned identities, so
             * the SDK does not guess. Without this the blob client fails to
             * authenticate even though exactly one identity is attached.
             */
            { name: 'AZURE_CLIENT_ID', value: apiIdentity.properties.clientId }
            // Invitation emails embed this. The default is localhost, which
            // would send staff a dead link.
            { name: 'ADMIN_URL', value: adminExternalUrl }
            /**
             * The sender Brevo will actually accept.
             *
             * The schema default is no-reply@acmefoods.example, and Brevo
             * refuses it: the address is not a verified sender and the domain
             * is not authenticated, so mail is accepted over SMTP and then
             * rejected internally. The API cannot see that happen. It logs a
             * successful send and returns 202 either way, which is why this
             * went unnoticed for a fortnight.
             *
             * app@acmefoods.example is verified as a single sender, which is
             * what makes it send at all. Its DKIM is still Brevo's default
             * rather than one for acmefoods.example, so DMARC does not align
             * and placement is not guaranteed. Authenticating the domain is
             * the real fix and is still outstanding.
             */
            { name: 'MAIL_FROM', value: 'Acme Foods <app@acmefoods.example>' }
            /**
             * One proxy in front: the Container Apps ingress.
             *
             * Express needs this to work `req.ip` back out of X-Forwarded-For,
             * and the rate limiter on the auth endpoints counts per IP, so a
             * wrong number here does not fail loudly. Too low and every caller
             * looks like the ingress and shares one budget; too high and a
             * caller can forge an address and mint its own. Verify after any
             * ingress change: two callers on different addresses must throttle
             * independently.
             */
            { name: 'TRUST_PROXY_HOPS', value: '1' }
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'AUTH_SECRET', secretRef: 'auth-secret' }
            { name: 'SMTP_URL', secretRef: 'smtp-url' }
          ], assistantEnv)
          probes: [
            // Liveness checks nothing external on purpose: a dead database
            // must stop traffic, not restart a healthy process.
            {
              type: 'Startup'
              httpGet: { path: '/healthz', port: 3001 }
              periodSeconds: 5
              failureThreshold: 30
              timeoutSeconds: 3
            }
            {
              type: 'Liveness'
              httpGet: { path: '/healthz', port: 3001 }
              periodSeconds: 30
              failureThreshold: 3
              timeoutSeconds: 3
            }
            // Generous on purpose. A wrong DATABASE_URL presents here, and a
            // minute of retries with logs beats an instant failure with none.
            {
              type: 'Readiness'
              httpGet: { path: '/readyz', port: 3001 }
              periodSeconds: 10
              failureThreshold: 6
              timeoutSeconds: 5
              successThreshold: 1
            }
          ]
        }
      ]
      scale: {
        /**
         * One, not zero, for three reasons. (The admin keeps one too, for a
         * reason of its own: see its scale block.)
         *
         * Internal ingress means the pipeline cannot curl this app, so the
         * deploy check falls back to the control plane's health state, and
         * with no replica there is nothing to report. The admin's server-side
         * fetch has no timeout and no retry, so a cold start is a slow page
         * with no feedback. And a warm replica holds one connection pool
         * instead of churning them against a server that allows 35.
         *
         * If anyone sets this back to zero to save a few dollars, the deploy
         * verification silently stops meaning anything.
         */
        minReplicas: 1
        // Two, not three: pg's pool defaults to 10 per replica against ~35
        // connections, which must leave room for a migration run, the
        // bootstrap script and somebody's psql session.
        maxReplicas: 2
        rules: [
          {
            name: 'http'
            http: { metadata: { concurrentRequests: '40' } }
          }
        ]
      }
    }
  }
}

/**
 * Where an API error goes.
 *
 * Action groups are global; the resource rejects a regional location.
 * `groupShortName` is capped at 12 characters and appears in the email
 * subject. Azure emails the address a confirmation first — until somebody
 * clicks it the receiver exists and delivers nothing.
 */
resource actionGroup 'Microsoft.Insights/actionGroups@2023-01-01' = if (enableAlerts) {
  name: actionGroupName
  location: 'global'
  tags: tags
  properties: {
    groupShortName: 'airlock'
    enabled: true
    emailReceivers: [
      {
        name: 'engineering'
        emailAddress: alertEmail
        useCommonAlertSchema: true
      }
    ]
  }
}

/**
 * The query matters more than the rule.
 *
 * `level >= 50` catches pino's error and fatal, which covers every unmapped
 * exception ApiExceptionFilter logs and every 5xx pino-http logs.
 *
 * The third clause is the one that earns its place. assertProductionSecrets
 * throws *before* the logger exists, so a missing AUTH_SECRET or SMTP_URL
 * prints an unstructured stack trace with no level field — exactly the
 * failure most likely on a first deployment, and exactly what a level-only
 * query misses. parse_json returns null for those lines and the regex picks
 * them up.
 *
 * No ago() filter: the rule injects windowSize itself and a hand-written time
 * filter fights it.
 *
 * The app name is substituted with replace() because a Bicep multi-line
 * string does **not** interpolate — `${...}` inside ''' is literal text. Left
 * as interpolation this deploys green and silently never matches anything,
 * which is worse than failing. replace() rather than format() because KQL
 * uses braces for dynamic literals and would collide with placeholders.
 */
var apiErrorQueryTemplate = '''
ContainerAppConsoleLogs_CL
| where ContainerAppName_s == "__API_APP_NAME__"
| extend entry = parse_json(Log_s)
| extend level = toint(entry.level), status = toint(entry.res.statusCode)
| where level >= 50
     or status >= 500
     or (isnull(entry) and Log_s matches regex @"(?i)(refusing to start|uncaughtexception|unhandledrejection|^\\s*at\\s)")
| project TimeGenerated, RevisionName_s, level, status,
          msg = tostring(entry.msg), reqId = tostring(entry.reqId),
          method = tostring(entry.req.method), url = tostring(entry.req.url),
          raw = Log_s
'''

var apiErrorQuery = replace(apiErrorQueryTemplate, '__API_APP_NAME__', apiAppName)

resource apiErrorAlert 'Microsoft.Insights/scheduledQueryRules@2023-12-01' = if (enableAlerts) {
  name: apiAlertName
  // Must match the workspace's region. 'global' is rejected here.
  location: location
  tags: tags
  kind: 'LogAlert'
  properties: {
    displayName: 'airlock API — errors and 5xx'
    description: 'Fires when the API logs at error level, returns a 5xx, or refuses to boot.'
    severity: 2
    enabled: true
    scopes: [logs.id]
    evaluationFrequency: 'PT15M'
    windowSize: 'PT15M'
    criteria: {
      allOf: [
        {
          query: apiErrorQuery
          timeAggregation: 'Count'
          operator: 'GreaterThan'
          // Any single error pages somebody. For three staff in one timezone
          // that is right; raise it rather than widening the window if it
          // proves noisy.
          threshold: 0
          dimensions: []
          failingPeriods: {
            numberOfEvaluationPeriods: 1
            minFailingPeriodsToAlert: 1
          }
        }
      ]
    }
    /**
     * Auto-resolve, and no action suppression.
     *
     * These two are mutually exclusive — setting `muteActionsDuration`
     * alongside this is rejected with "Auto mitigation must be disabled when
     * action suppression is set".
     *
     * Auto-mitigation is the better half of that trade. A fired alert stays
     * fired while the condition persists rather than re-notifying every
     * evaluation, so a crash loop is one email, not one every fifteen
     * minutes — which is what suppression was there to prevent. It also
     * resolves itself, so an alert left open does not mask the next incident.
     */
    autoMitigate: true
    actions: {
      actionGroups: [actionGroup.id]
    }
  }
}

output registryLoginServer string = registry.properties.loginServer
output registryName string = registry.name
output adminAppName string = admin.name
output adminUrl string = 'https://${admin.properties.configuration.ingress.fqdn}'
output apiAppName string = api.name
// Public since the ingress flip, and the value an EAS build bakes in as
// EXPO_PUBLIC_API_URL. Read from real ingress rather than the derived name,
// so a deploy reports the address that actually exists.
output apiUrl string = 'https://${api.properties.configuration.ingress.fqdn}'
output postgresFqdn string = postgres.properties.fullyQualifiedDomainName
output postgresDatabase string = databaseName
output photoStorageAccount string = storage.name
output assistantEndpoint string = assistantEnabled ? assistantEndpoint : ''
output assistantDeployment string = assistantDeploymentName
output photoContainerUrl string = '${storage.properties.primaryEndpoints.blob}${photoContainerName}'
// The connection string is deliberately not an output: deployment outputs are
// stored in the deployment history in plain text.
