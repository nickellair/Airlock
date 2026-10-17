"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

const LENGTH = 6;

/**
 * The six code boxes.
 *
 * Behaviour the spec asks for and people expect: typing advances, backspace on
 * an empty box steps back, arrow keys move, and pasting a whole code fills
 * every box at once. It submits on the sixth digit rather than making someone
 * reach for a button.
 *
 * The boxes are deliberately unnamed: the joined code is handed to the
 * parent, which posts it from a hidden field. That is what lets these empty
 * themselves on submit without the form losing what was typed.
 */
export function CodeBoxes({
  onComplete,
  disabled,
}: {
  onComplete: (code: string) => void;
  disabled?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(""));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  function focus(index: number) {
    inputs.current[Math.min(Math.max(index, 0), LENGTH - 1)]?.focus();
  }

  function commit(next: string[]) {
    if (next.every((digit) => digit !== "")) {
      onComplete(next.join(""));
      /**
       * Clear on submit rather than on the reply.
       *
       * The code is already in the hidden field the form is posting, so
       * emptying the boxes loses nothing — and it means a refused code
       * leaves six empty boxes and a message rather than six wrong digits
       * that have to be backspaced before "Try again." can be taken up on.
       */
      setDigits(Array(LENGTH).fill(""));
      focus(0);
      return;
    }

    setDigits(next);
  }

  function handleChange(index: number, raw: string) {
    const digit = raw.replace(/\D/g, "").at(-1) ?? "";
    const next = [...digits];
    next[index] = digit;
    commit(next);
    if (digit) focus(index + 1);
  }

  function handleKeyDown(
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Backspace" && digits[index] === "") {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      focus(index - 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focus(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focus(index + 1);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (pasted === "") return;

    event.preventDefault();
    const next = Array.from(
      { length: LENGTH },
      (_, index) => pasted[index] ?? "",
    );
    commit(next);
    focus(Math.min(pasted.length, LENGTH - 1));
  }

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            inputs.current[index] = element;
          }}
          value={digit}
          disabled={disabled}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${index + 1} of ${LENGTH}`}
          maxLength={1}
          className={cn(
            "size-12 rounded-control border border-border bg-sunken text-center",
            "font-display text-[20px] text-ink",
            "transition-colors focus:border-green focus:bg-card",
            "disabled:opacity-60",
          )}
        />
      ))}
    </div>
  );
}
