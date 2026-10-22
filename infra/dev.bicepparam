using './main.bicep'

param environmentName = 'dev'
param location = 'uaenorth'

// Overridden by the pipeline with the build id. The value here is only what
// a hand-run deployment gets.
param adminImageTag = 'latest'
param apiImageTag = 'latest'

param alertEmail = 'app@acmefoods.example'

/**
 * Secrets come from the environment, never from this file.
 *
 * `readEnvironmentVariable` with no default throws at **compile time**, so a
 * deployment missing a secret fails before it touches Azure rather than
 * half-configuring a container app that then cannot boot. One code path serves
 * both a hand-run deploy and a pipeline run:
 *
 *   export ACME_PG_PASSWORD=$(openssl rand -hex 24)   # alphanumeric on purpose
 *   export ACME_AUTH_SECRET=$(openssl rand -base64 32)
 *   export ACME_SMTP_URL='smtp://<login>%40smtp-brevo.com:<SMTP key>@smtp-relay.brevo.com:587'
 *
 * One caution worth knowing: this template re-supplies the Postgres password
 * on every run, so a hand-run deploy with a *different* value silently rotates
 * the database out from under whatever the pipeline holds. Keep one source of
 * truth for it; there is no technical guard.
 */
param postgresAdminPassword = readEnvironmentVariable('ACME_PG_PASSWORD')
param authSecret = readEnvironmentVariable('ACME_AUTH_SECRET')
param smtpUrl = readEnvironmentVariable('ACME_SMTP_URL')
