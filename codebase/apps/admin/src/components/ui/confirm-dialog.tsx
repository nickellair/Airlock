import { Button, ButtonLink } from "./button";
import { Dialog } from "./overlay";

/**
 * "Confirm before deleting anything" is a spec rule, and the prototype removed
 * addresses, products and users with no confirmation at all.
 *
 * URL-driven like the other overlays: the trigger is a link, so this renders
 * on the server and the destructive action is a plain form post.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  returnHref,
  action,
  hidden,
  tone = "danger",
}: {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  /** Where Cancel and the close button go. */
  returnHref: string;
  /** The Server Action that performs the thing being confirmed. */
  action: (formData: FormData) => void | Promise<void>;
  /** Hidden fields the action needs, e.g. which record. */
  hidden?: Record<string, string>;
  tone?: "danger" | "primary";
}) {
  return (
    <Dialog
      title={title}
      returnHref={returnHref}
      footer={
        <>
          <ButtonLink href={returnHref} variant="secondary" size="sm">
            Cancel
          </ButtonLink>
          <form action={action}>
            {Object.entries(hidden ?? {}).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <Button type="submit" variant={tone} size="sm">
              {confirmLabel}
            </Button>
          </form>
        </>
      }
    >
      <p className="text-sm text-muted">{body}</p>
    </Dialog>
  );
}
