"use client";

import { useActionState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { DateText } from "@/components/ui/date-text";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { resendInvitationAction } from "../actions";

/**
 * How one staff member gets in: the spec's Password, Resend invitation and
 * Sign-in history block.
 *
 * Nothing here sets a password. Only its owner can do that, from My account
 * — an Administrator can remove one, which is the recovery path, but giving
 * somebody a password they did not choose would mean Acme knowing it.
 */
export function SignInPanel({
  staffId,
  hasPassword,
  invitedAt,
  lastSignInAt,
  mayRemovePassword,
  isSelf,
  notice,
}: {
  staffId: string;
  hasPassword: boolean;
  invitedAt?: string;
  lastSignInAt?: string;
  /** Administrator only, never on yourself; the API enforces both. */
  mayRemovePassword: boolean;
  isSelf: boolean;
  /** Why the last removal did nothing, when it did nothing. */
  notice?: string;
}) {
  const [state, resend, pending] = useActionState(resendInvitationAction, IDLE);

  return (
    <div className="space-y-4 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-sunken px-3 py-2.5">
        <span className="flex items-center gap-2 text-[13px] text-ink">
          Password
          <Badge tone={hasPassword ? "green" : "neutral"}>
            {hasPassword ? "Set" : "Not set"}
          </Badge>
        </span>

        {isSelf && (
          <ButtonLink href="/account" variant="ghost" size="sm">
            Manage in My account
          </ButtonLink>
        )}

        {hasPassword && mayRemovePassword && (
          <ButtonLink
            href={`/users?user=${staffId}&confirm=remove-password`}
            variant="ghost"
            size="sm"
            scroll={false}
          >
            Remove password
          </ButtonLink>
        )}
      </div>

      {notice && (
        <p role="status" className="text-xs text-muted">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted">
          {invitedAt ? (
            <>
              Invitation sent <DateText iso={invitedAt} withTime />
            </>
          ) : (
            <>No invitation has been sent yet.</>
          )}
          {lastSignInAt && (
            <>
              {" · last signed in "}
              <DateText iso={lastSignInAt} withTime />
            </>
          )}
        </div>

        <form action={resend}>
          <input type="hidden" name="staffId" value={staffId} />
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Sending…" : "Resend invitation"}
          </Button>
        </form>
      </div>

      <FormStatus state={state} />
    </div>
  );
}
