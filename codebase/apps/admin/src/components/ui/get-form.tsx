"use client";

import { createContext, useContext, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils/cn";

const Pending = createContext(false);

/** Whether the GetForm around this has a navigation in flight. */
export function useGetFormPending(): boolean {
  return useContext(Pending);
}

/**
 * A GET form that moves through the app without reloading the page.
 *
 * Why not `next/form`, which exists for exactly this: it builds the URL with
 * `new FormData(form)` and leaves the pressed button out. Forms here carry
 * meaning on their buttons (Previous and Next send `pp`, Review sends
 * `add=review`), and a native submit includes the pressed button's name and
 * value, so `next/form` would have quietly dropped the page number and the
 * step. This builds the URL the way the browser does, submitter included,
 * and hands it to the router.
 *
 * Without JavaScript it is still a plain `<form method="get">` and submits
 * natively, so nothing that worked before hydration stops working.
 *
 * A submit button may carry `data-history="push"` to add a history entry.
 * Everything else replaces the current one: paging or searching inside an
 * overlay is not somewhere Back should walk back through.
 *
 * While the next page is on its way `data-pending` is set on the form and
 * `useGetFormPending()` is true, and a second submit is ignored, so a
 * double-click on Next cannot skip a page.
 */
export function GetForm({
  action,
  className,
  children,
  ...rest
}: Omit<React.ComponentProps<"form">, "action" | "method" | "onSubmit"> & {
  action: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    const query = new URLSearchParams();
    for (const [name, value] of data) {
      if (typeof value === "string") query.append(name, value);
    }

    const href = `${action}?${query}`;
    const push = submitter?.getAttribute("data-history") === "push";

    startTransition(() => {
      if (push) router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    });
  }

  return (
    <form
      {...rest}
      method="get"
      action={action}
      onSubmit={onSubmit}
      data-pending={pending ? "" : undefined}
      aria-busy={pending}
      className={cn("group/get-form", className)}
    >
      <Pending.Provider value={pending}>{children}</Pending.Provider>
    </form>
  );
}
