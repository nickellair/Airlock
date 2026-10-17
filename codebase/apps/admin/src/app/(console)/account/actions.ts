"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import {
  passwordSchema,
  themeSchema,
  THEME_COOKIE_MAX_AGE,
} from "@app/contracts";
import { ApiError, api } from "@/lib/api/client";
import { requireSession } from "@/lib/auth/session";
import { signOutOfApi } from "@/lib/auth/sign-in";
import { forgetSessionToken } from "@/lib/auth/token";
import { THEME_COOKIE } from "@/lib/theme";
import { actionError, actionSuccess, type ActionState } from "@/lib/forms";

/**
 * My account: the theme, the optional password, and signing out.
 *
 * Everything here acts on the signed-in person and takes no id, so there is
 * nothing to authorise beyond having a session — the API reads the subject
 * from the token rather than from the request body, which is what makes
 * "change my password" unable to become "change theirs".
 */

export async function signOutAction(): Promise<void> {
  // Revoke it at the API first. If this fails the cookie survives, which is
  // the safe way round: a cleared cookie with a live session elsewhere is a
  // session nobody can reach to revoke.
  try {
    await signOutOfApi();
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }

  await forgetSessionToken();
  redirect("/sign-in");
}

/**
 * Light, Semi-dark or Dark.
 *
 * Written twice on purpose: to the staff row, so it follows the person to
 * another machine, and to a cookie, so the very first paint of the next
 * request is already right. Only the cookie is read during render — see
 * lib/theme.ts — because reading it is cheap and asking the API for a theme
 * before showing anything would mean a blank screen.
 */
export async function setThemeAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireSession();

  const parsed = themeSchema.safeParse(formData.get("theme"));
  if (!parsed.success) return actionError("That is not one of the themes.");

  try {
    await api.patch("/auth/me/theme", { theme: parsed.data });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status >= 500) throw error;
    return actionError(error.message);
  }

  const store = await cookies();
  store.set(THEME_COOKIE, parsed.data, {
    sameSite: "lax",
    path: "/",
    maxAge: THEME_COOKIE_MAX_AGE,
  });

  revalidatePath("/", "layout");

  return actionSuccess("Saved");
}

export async function setPasswordAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireSession();

  const parsed = passwordSchema.safeParse(formData.get("password"));
  if (!parsed.success) {
    return actionError(parsed.error.issues[0]?.message ?? "Choose a longer password.", {
      password: [parsed.error.issues[0]?.message ?? "Choose a longer password."],
    });
  }

  if (formData.get("password") !== formData.get("confirm")) {
    return actionError("Those two passwords do not match.", {
      confirm: ["Those two passwords do not match."],
    });
  }

  const current = String(formData.get("current") ?? "");

  try {
    await api.put("/auth/me/password", {
      password: parsed.data,
      ...(current ? { current } : {}),
    });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status >= 500) throw error;
    // The API distinguishes "you did not give your current password" from
    // "that is not your current password"; both belong on that field.
    return actionError(error.message, { current: [error.message] });
  }

  revalidatePath("/account");

  return actionSuccess("Saved. We've emailed you about the change.");
}

/**
 * The same removal, for the confirm dialog.
 *
 * ConfirmDialog is URL-driven and posts a plain form, so its action takes
 * only FormData and answers with a redirect rather than a status. Two entry
 * points to one call, because the confirmation is a different shape of
 * interaction, not a different operation.
 */
export async function removePasswordAndReturn(): Promise<void> {
  await requireSession();

  try {
    await api.delete("/auth/me/password");
  } catch (error) {
    if (!(error instanceof ApiError) || error.status >= 500) throw error;
  }

  revalidatePath("/account");
  redirect("/account");
}
