using './main.bicep'

param environmentName = 'dev'
param location = 'uaenorth'

// Overridden by the pipeline with the build id. The value here is only what
// a hand-run deployment gets.
param adminImageTag = 'latest'

// Empty until the API is deployed. The admin will serve its sign-in page and
// every prerendered shell, then fail on anything that needs data — which is
// the honest behaviour for a panel whose backend does not exist yet.
param apiUrl = ''
