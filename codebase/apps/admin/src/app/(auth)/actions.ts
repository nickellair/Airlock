"use server";

import { redirect } from "next/navigation";
import {
  emailSchema,
  passwordSignInSchema,
  verifyCodeSchema,
} from "@app/contracts";
import { ApiError } from "@/lib/api/client";
import {
  requestSignInCode,
  signInWithPassword,
  verifySignInCode,
} from "@/lib/auth/sign-in";
import { keepSessionToken } from "@/lib/auth/token";
import { actionError, type ActionState } from "@/lib/forms";

/**
 * Signing in.
 *
 * All three actions here are thin: they validate enough to give a useful
 * message without a round trip, then let the API decide. Every rule that
 * matters — single use, expiry, the five-attempt lockout, and answering an
 * unknown address exactly like a known one — belongs there, because the
 * mobile app signs in through the same endpoints and must get the same
 * answers.
 *
 * The API's messages are shown as-is. They are the spec's words ("That code
 * isn't right. Try again."), and rewriting them here would mean two copies
 * of the product's wording.
 */

/** A relative path only. An absolute one here would be an open redirect. */
function safeNext(raw: FormDataEntryValue | null): string {
  const next = String(raw ?? "");

  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

/** Step 1: send the code, then move to step 2 carrying the address. */
export async function requestCodeAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"));

  if (!parsed.success) {
    return actionError("Enter a valid work email.", {
      email: [parsed.error.issues[0]?.message ?? "Enter a valid work email"],
    });
  }

  const next = safeNext(formData.get("next"));

  try {
    await requestSignInCode(parsed.data);
  } catch (error) {
    return actionError(readable(error, "We could not send a code just now."));
  }

  const params = new URLSearchParams({ email: parsed.data });
  if (next !== "/") params.set("next", next);

  redirect(`/sign-in/code?${params.toString()}`);
}

/** Step 2: the six digits. Signs in and lands where they were headed. */
export async function verifyCodeAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = verifyCodeSchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
  });

  if (!parsed.success) {
    return actionError(
      parsed.error.issues[0]?.message ?? "Enter the 6-digit code.",
    );
  }

  try {
    const { token } = await verifySignInCode(parsed.data.email, parsed.data.code);
    await keepSessionToken(token);
  } catch (error) {
    return actionError(readable(error, "We could not sign you in just now."));
  }

  redirect(safeNext(formData.get("next")));
}

/** The optional password branch. */
export async function passwordSignInAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = passwordSignInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return actionError("Enter your email and password.");
  }

  try {
    const { token } = await signInWithPassword(
      parsed.data.email,
      parsed.data.password,
    );
    await keepSessionToken(token);
  } catch (error) {
    return actionError(readable(error, "We could not sign you in just now."));
  }

  redirect(safeNext(formData.get("next")));
}

/**
 * Resend, from step 2.
 *
 * The same endpoint as step 1, which carries the 30-second window — so a
 * button mashed five times sends one email, and the countdown on screen is
 * telling the truth rather than guessing at it.
 */
export async function resendCodeAction(email: string): Promise<ActionState> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return actionError("Go back and enter your email again.");

  try {
    await requestSignInCode(parsed.data);
  } catch (error) {
    return actionError(readable(error, "We could not send a code just now."));
  }

  return { status: "success", message: "We've sent another code." };
}

/**
 * The API's message, or a fallback.
 *
 * A 4xx carries something a person can act on and it is the product's own
 * wording. A 5xx does not, and must not be rendered as advice — but it also
 * must not throw here: a failed sign-in should say so on the sign-in screen,
 * not replace it with an error page.
 */
function readable(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.status < 500
    ? error.message
    : fallback;
}
