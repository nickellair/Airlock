import { describe, expect, it } from "vitest";
import { callerIp, describeDevice } from "./device.js";

describe("describeDevice", () => {
  const CASES: [string, string][] = [
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Chrome on macOS",
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      "Safari on macOS",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      "Edge on Windows",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1",
      "Safari on iPhone",
    ],
    [
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      "Chrome on Android",
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0",
      "Firefox on Linux",
    ],
  ];

  for (const [agent, expected] of CASES) {
    it(`reads ${expected}`, () => {
      expect(describeDevice(agent)).toBe(expected);
    });
  }

  /** Edge and Opera both claim to be Chrome; the specific name has to win. */
  it("prefers the specific browser over the engine it claims", () => {
    expect(
      describeDevice(
        "Mozilla/5.0 (Windows NT 10.0) Chrome/131.0.0.0 Safari/537.36 OPR/114.0.0.0",
      ),
    ).toBe("Opera on Windows");
  });

  /** iPadOS in desktop mode says Macintosh, so iPad has to be checked first. */
  it("reads an iPad as an iPad, not a Mac", () => {
    expect(
      describeDevice(
        "Mozilla/5.0 (iPad; CPU OS 17_1 like Mac OS X) AppleWebKit/605.1.15 Version/17.1 Safari/604.1",
      ),
    ).toBe("Safari on iPad");
  });

  it("says so rather than guessing", () => {
    expect(describeDevice(undefined)).toBe("Unknown device");
    expect(describeDevice("")).toBe("Unknown device");
    expect(describeDevice("curl/8.7.1")).toBe("Unknown device");
  });
});

describe("callerIp", () => {
  it("takes the client end of a forwarded chain", () => {
    expect(
      callerIp({ "x-forwarded-for": "203.0.113.5, 10.0.0.1, 10.0.0.2" }, "10.0.0.3"),
    ).toBe("203.0.113.5");
  });

  it("falls back to the socket when nothing was forwarded", () => {
    expect(callerIp({}, "203.0.113.9")).toBe("203.0.113.9");
  });

  it("tidies the IPv6-mapped form Express reports", () => {
    expect(callerIp({}, "::ffff:127.0.0.1")).toBe("127.0.0.1");
  });

  it("is empty rather than wrong when there is nothing to report", () => {
    expect(callerIp({}, undefined)).toBe("");
  });
});
