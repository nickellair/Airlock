"use client";

import { useRouter } from "next/navigation";
import { CodeBoxes } from "./_code-boxes";

/**
 * Wires the six boxes to what happens on completion.
 *
 * There is nothing to verify against yet, so a full code continues into the
 * console. When the API lands, this is where the code is posted and where the
 * wrong-code and five-attempt-lockout messages appear.
 */
export function CodeEntry() {
  const router = useRouter();

  return (
    <div className="mt-6">
      <CodeBoxes onComplete={() => router.push("/")} />
    </div>
  );
}
