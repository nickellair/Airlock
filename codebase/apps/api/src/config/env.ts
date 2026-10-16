import { z } from "zod";

/**
 * 12-factor III: all config comes from the environment, and the app refuses to
 * start if any of it is missing or malformed. No secret gets a default — a
 * missing DATABASE_URL must fail at boot, not at the first query.
 */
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
   * Where uploaded product photos are written.
   *
   * A directory today; Azure Blob Storage in production, which is a change of
   * adapter rather than of configuration shape. Defaulted because a developer
   * who has not set it should still be able to upload a photo.
   */
  MEDIA_ROOT: z.string().default("./media"),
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

  return parsed.data;
}
