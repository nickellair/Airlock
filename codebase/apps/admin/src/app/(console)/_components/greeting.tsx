import { connection } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";

/**
 * "Good morning, Sam" and today's date, as the spec opens the dashboard.
 *
 * `await connection()` is required before touching the clock: with
 * `cacheComponents` enabled, calling `new Date()` in a component that could be
 * prerendered throws at build time. It tells Next this subtree is request-time
 * only, which is the truth — a greeting that says "morning" in a build
 * artifact would be wrong by lunchtime.
 */
function partOfDay(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export async function Greeting() {
  await connection();

  const session = await requireSession();
  const now = new Date();
  const firstName = session.name.split(" ").at(0) ?? session.name;

  return (
    <div>
      <h2 className="font-display text-xl font-bold text-ink">
        {partOfDay(now.getHours())}, {firstName}
      </h2>
      <p className="mt-0.5 text-sm text-muted">
        <time dateTime={now.toISOString()}>{formatDate(now.toISOString())}</time>
      </p>
    </div>
  );
}
