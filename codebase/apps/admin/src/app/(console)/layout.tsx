import { Suspense } from "react";
import { Sidebar } from "@/components/console/sidebar";
import { TopBar } from "@/components/console/top-bar";
import { countActiveClients } from "@/lib/data/clients";
import { countAwaitingAcknowledgement } from "@/lib/data/orders";
import { countActiveProducts } from "@/lib/data/products";
import { requireSession } from "@/lib/auth/session";

/**
 * The console shell: sidebar, header, scrolling content.
 *
 * A server component. The prototype gated the whole console behind an `authed`
 * boolean in React state, which meant a refresh signed you out; the session is
 * read on the server here instead.
 */
export default async function ConsoleLayout({ children }: LayoutProps<"/">) {
  const session = await requireSession();
  const [awaiting, clients, products] = await Promise.all([
    countAwaitingAcknowledgement(),
    countActiveClients(),
    countActiveProducts(),
  ]);

  return (
    <div className="flex h-dvh overflow-hidden">
      {/* The sidebar marks the active route from the pathname, which is
          request-time URL data. */}
      <Suspense fallback={<div className="w-[260px] flex-none bg-green" />}>
        <Sidebar
          name={session.name}
          role={session.role}
          counts={{ awaiting, clients, products }}
        />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-[73px] border-b border-border" />}>
          <TopBar />
        </Suspense>
        <main id="main" className="flex-1 overflow-y-auto px-8 py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
