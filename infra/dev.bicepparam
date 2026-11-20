using './main.bicep'

param environmentName = 'dev'
param location = 'uaenorth'

// Overridden by the pipeline with the build id. The value here is only what
// a hand-run deployment gets.
param adminImageTag = 'latest'
param apiImageTag = 'latest'

param alertEmail = 'app@acmefoods.example'

/**
 * The Acme Assistant's model.
 *
 * One model, because one is all this subscription can deploy. The quota check
 * of 20 Nov 2026 found 500 (thousand tokens a minute) of Global Standard quota
 * for gpt-5-mini in UAE North and none for gpt-5.6-luna, which is what a Free
 * Trial is given. See infra/decision-log/2026-11-20-assistant-model-quota.md.
 *
 * The version is the one `az cognitiveservices model list --location uaenorth`
 * offered on that day. It is pinned and never upgraded automatically.
 *
 * Capacity is in thousands of tokens a minute. 50 is a tenth of the quota and
 * a guess: what a turn costs has not been measured. Raise it after the
 * evaluation if the report shows the model being rate limited.
 *
 * Once the subscription is Pay-As-You-Go, add gpt-5.6-luna beside it, run the
 * evaluation (`pnpm --filter api assistant:eval`) against each, and name the
 * winner in assistantDeployment.
 *
 * To run the evaluation from a developer's machine, set the engineer's object
 * id (`az ad signed-in-user show --query id -o tsv`) for the duration:
 *
 *   param assistantEvaluatorPrincipalId = '<object id of the engineer>'
 *
 * Emptying it afterwards does not remove the access. See D6 of
 * infra/decision-log/2026-11-15-assistant-model.md for the command that does.
 */
param assistantModels = [
  { name: 'gpt-5-mini', version: '2025-08-07', capacity: 50 }
]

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
