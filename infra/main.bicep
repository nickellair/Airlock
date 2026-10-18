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
//   Container App: admin    the Next server
//
// The API and the database are deliberately absent. They arrive in the next
// pass; this file is written so adding them is additive rather than a
// rewrite — the environment and registry they need already exist here.

@description('Short environment name, used in resource names. e.g. dev, staging, prod')
@allowed(['dev', 'staging', 'prod'])
param environmentName string

@description('Azure region. Container Apps is not available everywhere.')
param location string = resourceGroup().location

@description('Image tag to deploy. The pipeline passes the build id.')
param adminImageTag string = 'latest'

@description('Public base URL of the API. Empty until the API is deployed.')
param apiUrl string = ''

// Registry names allow only lowercase alphanumerics, so they cannot carry a
// hyphen like every other name here.
var prefix = 'airlock${environmentName}'
var registryName = prefix
var logsName = 'log-airlock-${environmentName}'
var environmentResourceName = 'cae-airlock-${environmentName}'
var adminAppName = 'ca-airlock-admin-${environmentName}'

var tags = {
  product: 'airlock'
  environment: environmentName
  managedBy: 'bicep'
}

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
            // image — see the note in apps/admin/next.config.ts.
            { name: 'API_URL', value: apiUrl }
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
         * Zero when nobody is working.
         *
         * Acme is three staff in one timezone, so the panel is idle most of
         * the day and all night. The cost is a cold start on the first
         * request of the morning; the saving is most of the bill. Raise
         * this to 1 if that first load is judged too slow in practice.
         */
        minReplicas: 0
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

output registryLoginServer string = registry.properties.loginServer
output registryName string = registry.name
output adminAppName string = admin.name
output adminUrl string = 'https://${admin.properties.configuration.ingress.fqdn}'
