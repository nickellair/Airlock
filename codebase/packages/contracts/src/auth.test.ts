import { describe, expect, it } from "vitest";
import { resetPasswordSchema } from "./auth.js";

describe("resetPasswordSchema", () => {
  it("accepts a password typed the same way twice", () => {
    const result = resetPasswordSchema.safeParse({
      password: "long enough pass",
      confirm: "long enough pass",
    });

    expect(result.success).toBe(true);
  });

  it("puts a mismatch on the confirm field", () => {
    const result = resetPasswordSchema.safeParse({
      password: "long enough pass",
      confirm: "long enough pasS",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ["confirm"],
        message: "Those two passwords do not match.",
      }),
    ]);
  });

  it("holds a reset to the same length floor as one set by its owner", () => {
    const result = resetPasswordSchema.safeParse({
      password: "too short",
      confirm: "too short",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["password"]);
  });
});
