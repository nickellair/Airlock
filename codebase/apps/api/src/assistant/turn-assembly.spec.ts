import { describe, expect, it } from "vitest";
import { tidySentence } from "./turn-assembly.js";

describe("tidySentence", () => {
  it("turns an em dash into a comma, however it is spaced", () => {
    expect(tidySentence("I found these \u2014 pick one.")).toBe("I found these, pick one.");
    expect(tidySentence("I found these\u2014pick one.")).toBe("I found these, pick one.");
  });

  it("does not leave a doubled comma behind", () => {
    expect(tidySentence("Here they are, \u2014 pick one.")).toBe("Here they are, pick one.");
  });

  it("leaves a sentence without one as it was, trimmed", () => {
    expect(tidySentence("  Here is your price for that. ")).toBe("Here is your price for that.");
  });
});
