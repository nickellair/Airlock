import { describe, expect, it } from "vitest";
import { clientCodeSchema } from "./ids.js";

const valid = (code: string) => clientCodeSchema.safeParse(code).success;

describe("clientCodeSchema", () => {
  it("accepts Acme's customer numbers as Acme writes them", () => {
    // From Acme's own customer list, 7 Dec 2026.
    for (const code of ["GLC-1-0001", "GLC-2-0002", "GLC-5-0001", "GLC-A-0003", "GEC-H-0002", "TST-B-0001"]) {
      expect(valid(code), code).toBe(true);
    }
  });

  it("refuses the prefix the app used to add", () => {
    expect(valid("C-GLC-1-0001")).toBe(false);
    expect(valid("C-CPK-001")).toBe(false);
  });

  it("refuses Acme's numbers that do not follow the format", () => {
    for (const code of ["C180", "GBD-X101", "GLC-A-001", "GLC-AB-0001", "GLC-A-00001"]) {
      expect(valid(code), code).toBe(false);
    }
  });

  it("refuses lowercase and stray spaces, which the forms upper-case and trim before checking", () => {
    expect(valid("glc-a-0001")).toBe(false);
    expect(valid(" GLC-A-0001")).toBe(false);
  });

  it("says what a code should look like", () => {
    const result = clientCodeSchema.safeParse("CPK");
    expect(result.error?.issues[0]?.message).toBe("Client code must look like GLC-1-0001");
  });
});
