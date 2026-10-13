import { orderStatusSchema } from "@app/contracts";

export default function Home() {
  // Proves @app/contracts resolves and types correctly from the admin app.
  const statuses = orderStatusSchema.options;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">airlock Admin</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Scaffold is wired. Start building in{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.85em] dark:bg-zinc-800">
            src/app
          </code>
          .
        </p>
      </div>

      <div>
        <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Order statuses (from @app/contracts)
        </h2>
        <ol className="mt-2 flex flex-wrap gap-2">
          {statuses.map((status) => (
            <li
              key={status}
              className="rounded border border-zinc-200 px-2 py-1 text-sm capitalize dark:border-zinc-700"
            >
              {status}
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}
