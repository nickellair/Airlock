/**
 * The shape every Server Action returns, so forms can report themselves
 * consistently through `useActionState` and `<FormStatus>`.
 *
 * Lives here rather than beside the component because Server Actions import
 * it, and a "use server" module should not reach into the component tree.
 */
export type ActionState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | {
      status: "error";
      message: string;
      /** Keyed by form field name, for inline errors. */
      fieldErrors?: Record<string, string[]>;
    };

export const IDLE: ActionState = { status: "idle" };

export function actionError(
  message: string,
  fieldErrors?: Record<string, string[]>,
): ActionState {
  return { status: "error", message, fieldErrors };
}

export function actionSuccess(message: string): ActionState {
  return { status: "success", message };
}
