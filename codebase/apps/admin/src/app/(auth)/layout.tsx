/**
 * The sign-in shell: a dark green screen with a single centred card, and none
 * of the console chrome. Matches the prototype's login treatment.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-green-deep to-green px-6">
      <main id="main" className="w-full max-w-sm">
        {children}
      </main>
    </div>
  );
}
