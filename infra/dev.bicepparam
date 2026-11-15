using './main.bicep'

param environmentName = 'dev'
param location = 'uaenorth'

// Overridden by the pipeline with the build id. The value here is only what
// a hand-run deployment gets.
param adminImageTag = 'latest'
param apiImageTag = 'latest'

param alertEmail = 'app@acmefoods.example'

/**
 * The Acme Assistant's model. Empty until the subscription has model quota.
 *
 * A Free Trial subscription may have none, and a deployment with no quota
 * fails the whole template, so check the quota tier in the portal (Foundry,
 * Quota) before filling this in. The reasoning is in
 * infra/decision-log/2026-11-15-assistant-model.md.
 *
 * Then list both candidates, run the evaluation against each (see
 * codebase/apps/api/scripts/assistant-eval.mjs), and set assistantDeployment
 * to the one that passes. Versions are the ones the portal offers for Global
 * Standard in UAE North on the day; they are pinned here and never upgraded
 * automatically.
 *
 *   param assistantModels = [
 *     { name: 'gpt-5.6-luna', version: '<version>', capacity: 50 }
 *     { name: 'gpt-5-mini', version: '<version>', capacity: 50 }
 *   ]
 *   param assistantDeployment = 'gpt-5.6-luna'
 *   param assistantEvaluatorPrincipalId = '<object id of the engineer>'
 */
param assistantModels = []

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
