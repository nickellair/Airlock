import { z } from "zod";

/**
 * 12-factor III: all config comes from the environment, and the app refuses to
 * start if any of it is missing or malformed. No secret gets a default — a
 * missing DATABASE_URL must fail at boot, not at the first query.
 */
/**
 * The stand-in secret, and the one value production refuses.
 *
 * Written out rather than generated so two processes in development agree:
 * a random default would invalidate every code the moment the API restarted.
 */
export const DEVELOPMENT_AUTH_SECRET = "airlock-development-secret-only";

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // 12-factor VII: the port is given to us, never hardcoded.
  PORT: z.coerce.number().int().positive().default(3001),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),

  // No default: this is the one that must fail loudly.
  DATABASE_URL: z.string().url(),

  /**
   * How many reverse proxies sit in front of this API.
   *
   * Express works `req.ip` back from the right-hand end of X-Forwarded-For,
   * trusting this many hops. It is what makes a per-IP rate limit mean
   * anything. At 0 behind a proxy every caller looks like the proxy and the
   * limit becomes one shared budget; set it higher than the real number of
   * hops and a caller can prepend a forged address and mint a budget of its
   * own. Both failures are quiet, which is why this is configuration rather
   * than a constant.
   *
   * 0 in development, where nothing is in front. Azure Container Apps ingress
   * is one hop. Verify it after any ingress change rather than assuming: two
   * callers on different addresses must throttle independently.
   *
   * Note this is deliberately NOT what `callerIp` in auth/device.ts does.
   * That one reads the left-hand end for a history row a person reads, and
   * says in its own comment that it must not be reused for a rate limit.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),

  /**
   * Where uploaded product photos are written.
   *
   * A directory today; Azure Blob Storage in production, which is a change of
   * adapter rather than of configuration shape. Defaulted because a developer
   * who has not set it should still be able to upload a photo.
   */
  MEDIA_ROOT: z.string().default("./media"),

  /**
   * The blob container product photos live in, when they live in one.
   *
   * Set, and photos go to Azure Blob Storage, authenticated with the API's
   * managed identity — `https://<account>.blob.core.windows.net/<container>`.
   * Unset, and they go to MEDIA_ROOT on disk, which is what a developer wants
   * and what a deployed container must not rely on: its filesystem is replaced
   * on every revision and is not shared between replicas.
   */
  MEDIA_BLOB_URL: z.string().url().optional(),

  /**
   * Keys the sign-in codes.
   *
   * A 6-digit code has a million possibilities, so any plain hash of one in a
   * leaked database falls instantly. An HMAC under a secret the database does
   * not contain is what makes the stored value useless on its own.
   *
   * Defaulted so a developer who has not touched .env can still sign in, and
   * the default is refused outright when NODE_ENV is production — see
   * `assertProductionSecrets`. That is the same stance the staff guard takes.
   */
  AUTH_SECRET: z.string().min(16).default(DEVELOPMENT_AUTH_SECRET),

  /**
   * Where email goes.
   *
   * Absent means the log adapter, which prints the message instead of
   * sending it — the right default for a machine with no mail server, and
   * the reason the auth layer needed no third-party service to be built.
   * compose.yaml runs Mailpit on 1025 for when you want to see real
   * messages: SMTP_URL=smtp://localhost:1025.
   */
  SMTP_URL: z.string().url().optional(),

  /**
   * The Azure AI endpoint the Acme Assistant's model is served from, e.g.
   * `https://<name>.openai.azure.com/openai/v1/`, with the name of the model
   * deployment to call.
   *
   * Reached with the API's managed identity, so there is no key here and
   * none anywhere else. Unset, the assistant runs on a scripted model in
   * development and tests, and answers "unavailable" in production.
   *
   * Deliberately not one of the settings production refuses to start
   * without. The assistant being unavailable is a degraded product; an API
   * that will not boot takes ordering down with it.
   */
  AZURE_AI_ENDPOINT: z.string().url().optional(),
  AZURE_AI_DEPLOYMENT: z.string().min(1).optional(),
  MAIL_FROM: z.string().default("airlock <no-reply@acmefoods.example>"),

  /**
   * Where order push notifications go.
   *
   * `expo` sends them through Expo's push service, which delivers to Firebase
   * for Android and to Apple for iOS. `log` prints them instead. Unset, a
   * production process sends and anything else logs, so a laptop never pushes
   * to a real phone by accident and a deployment needs no new setting.
   */
  PUSH_SENDER: z.enum(["expo", "log"]).optional(),

  /**
   * Expo's access token, when the EAS project has "enhanced security for push
   * notifications" switched on. Optional: without that setting Expo accepts a
   * send from anyone who holds a token, which is how most projects run.
   */
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),

  /** Used to build the links inside emails. No trailing slash. */
  ADMIN_URL: z.string().url().default("http://localhost:3000"),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(raw);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `Invalid environment configuration:\n${issues}\n\n` +
        `Copy .env.example to .env and fill in the missing values.`,
    );
  }

  assertProductionSecrets(parsed.data);

  return parsed.data;
}

/**
 * Refuse to boot a production process on development stand-ins.
 *
 * A defaulted secret is a convenience for a laptop and a vulnerability
 * anywhere else, and the failure mode without this check is silent: the app
 * works, and every sign-in code in the system is forgeable by anyone who has
 * read this file.
 */
function assertProductionSecrets(env: Env): void {
  if (env.NODE_ENV !== "production") return;

  const problems: string[] = [];

  if (env.AUTH_SECRET === DEVELOPMENT_AUTH_SECRET) {
    problems.push("AUTH_SECRET is still the development default");
  }

  if (!env.SMTP_URL) {
    problems.push("SMTP_URL is not set, so no email would be sent");
  }

  if (problems.length > 0) {
    throw new Error(
      `Refusing to start in production:\n${problems
        .map((problem) => `  - ${problem}`)
        .join("\n")}`,
    );
  }
}
