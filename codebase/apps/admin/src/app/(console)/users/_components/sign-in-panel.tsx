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
 * An Administrator can remove a colleague's password, leaving the code as
 * their way in, or reset it to one they type twice. Acme asked for the reset
 * knowing it means Acme knows that password until its owner changes it
 * (decision log, 26 Nov 2026). Your own is managed from My account.
 */
export function SignInPanel({
  staffId,
  hasPassword,
  invitedAt,
  lastSignInAt,
  mayManagePassword,
  isSelf,
  notice,
}: {
  staffId: string;
  hasPassword: boolean;
  invitedAt?: string;
  lastSignInAt?: string;
  /** Remove and Reset: Administrator only, never on yourself; the API enforces both. */
  mayManagePassword: boolean;
  isSelf: boolean;
  /** What the last removal or reset did, when the panel has something to say. */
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

        {mayManagePassword && (
          <div className="flex items-center gap-1">
            {hasPassword && (
              <ButtonLink
                href={`/users?user=${staffId}&confirm=remove-password`}
                variant="ghost"
                size="sm"
                scroll={false}
              >
                Remove password
              </ButtonLink>
            )}
            <ButtonLink
              href={`/users?user=${staffId}&confirm=reset-password`}
              variant="ghost"
              size="sm"
              scroll={false}
            >
              Reset password
            </ButtonLink>
          </div>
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
