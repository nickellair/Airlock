import { describe, expect, it } from "vitest";
import { nameAddress } from "./address";

describe("nameAddress", () => {
  it("shows a label alone and copies it when there is no code", () => {
    expect(nameAddress({ label: "Karama" })).toEqual({
      heading: "Karama",
      headingIsCode: false,
      copyText: "Karama",
      copies: "label",
    });
  });

  it("treats a blank code as no code", () => {
    expect(nameAddress({ label: "Karama", code: "  " }).copies).toBe("label");
  });

  it("shows the code under a different label and copies the code", () => {
    expect(nameAddress({ label: "Karama", code: "ST-0042" })).toEqual({
      heading: "Karama",
      headingIsCode: false,
      code: "ST-0042",
      copyText: "ST-0042",
      copies: "code",
    });
  });

  it("shows a label that is the code once, marked, and copies it as a code", () => {
    expect(nameAddress({ label: "ST-0042", code: "ST-0042" })).toEqual({
      heading: "ST-0042",
      headingIsCode: true,
      copyText: "ST-0042",
      copies: "code",
    });
  });
});
