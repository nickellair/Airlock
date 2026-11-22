import { Suspense } from "react";
import { ConsoleSidebar } from "./_components/console-sidebar";
import { ConsoleTopBar } from "./_components/console-top-bar";
import { ConsoleWalkthrough } from "./_components/console-walkthrough";

/**
 * The console shell: sidebar, header, scrolling content.
 *
 * Nothing is fetched here. The shell is static and prerendered; the sidebar's
 * session and counts, and the top bar's current path, are request-time data
 * and each streams into its own boundary. The prototype gated the whole
 * console behind an `authed` boolean in React state, which meant a refresh
 * signed you out; the session is read on the server, per request, instead.
 */
export default function ConsoleLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh overflow-hidden">
      <Suspense fallback={<div className="w-[260px] flex-none bg-green" />}>
        <ConsoleSidebar />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-[73px] border-b border-border" />}>
          <ConsoleTopBar />
        </Suspense>
        <main id="main" className="flex-1 overflow-y-auto px-8 py-7">
          {children}
        </main>
      </div>

      {/* Console-wide, so it introduces the panel whichever page you land on
          after signing in. It draws nothing until it has read localStorage,
          and its stops depend on the session, hence the boundary. */}
      <Suspense fallback={null}>
        <ConsoleWalkthrough />
      </Suspense>
    </div>
  );
}
