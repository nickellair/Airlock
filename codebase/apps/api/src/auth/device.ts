/**
 * "Chrome on macOS", from a user agent string.
 *
 * The spec asks the sign-in history for "device / browser", which is for a
 * person recognising their own sign-ins — "was that me?" — not for analytics.
 * So this is a short list of what Acme will actually be using, and anything it
 * does not recognise says so rather than guessing. The raw string is stored
 * alongside, because this will be wrong about something eventually and the
 * answer should be recoverable.
 *
 * Deliberately not a user-agent parsing library: those carry a regex database
 * that needs updating to stay accurate, which is a dependency to maintain for
 * a line of text in a table nobody reads twice.
 */
const BROWSERS: [RegExp, string][] = [
  // Order matters: every one of these also claims to be Safari or Chrome.
  [/\bEdg\//, "Edge"],
  [/\bOPR\//, "Opera"],
  [/\bSamsungBrowser\//, "Samsung Internet"],
  [/\bFirefox\//, "Firefox"],
  [/\bChrome\//, "Chrome"],
  [/\bSafari\//, "Safari"],
];

const PLATFORMS: [RegExp, string][] = [
  // iPad before Macintosh: iPadOS calls itself a Mac in desktop mode.
  [/\biPad\b/, "iPad"],
  [/\biPhone\b/, "iPhone"],
  [/\bAndroid\b/, "Android"],
  [/\bWindows NT\b/, "Windows"],
  [/\bMacintosh\b|\bMac OS X\b/, "macOS"],
  [/\bCrOS\b/, "ChromeOS"],
  [/\bLinux\b/, "Linux"],
];

export function describeDevice(userAgent: string | undefined): string {
  const agent = userAgent?.trim() ?? "";
  if (agent === "") return "Unknown device";

  const browser = BROWSERS.find(([pattern]) => pattern.test(agent))?.[1];
  const platform = PLATFORMS.find(([pattern]) => pattern.test(agent))?.[1];

  if (browser && platform) return `${browser} on ${platform}`;
  if (browser) return browser;
  if (platform) return platform;

  return "Unknown device";
}

/**
 * The caller's address, as close as we can get behind a proxy.
 *
 * `x-forwarded-for` is a list the proxies appended to, so the client is the
 * first entry. It is also trivially forgeable by the client, which is fine
 * for a history row a person reads and would not be fine for a rate limit
 * or an allow-list — do not reuse this for either without a trusted-proxy
 * configuration.
 */
export function callerIp(
  headers: Record<string, string | string[] | undefined>,
  fallback: string | undefined,
): string {
  const forwarded = headers["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const address = first?.split(",")[0]?.trim() || fallback || "";

  // Express reports IPv4 over IPv6 as ::ffff:127.0.0.1, which reads badly.
  return address.replace(/^::ffff:/, "");
}
