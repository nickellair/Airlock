import { afterEach, describe, expect, it, vi } from "vitest";
import { ExpoPushSender, ORDER_CHANNEL_ID } from "./expo-push-sender.js";

/**
 * The Expo adapter, against a stubbed fetch. What Expo's two endpoints
 * answer is documented at docs.expo.dev/push-notifications/sending-notifications;
 * these pin the parts the dispatcher depends on: tickets come back in the
 * order sent, a per-message refusal is a ticket rather than a throw, and a
 * refusal of the whole request is a throw the dispatcher retries.
 */
describe("ExpoPushSender", () => {
  afterEach(() => vi.unstubAllGlobals());

  function respond(status: number, body: unknown) {
    const fetch = vi.fn(async () => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  const message = (to: string) => ({
    to,
    title: "Delivered",
    body: "Your order AC-841205 has been delivered.",
    data: { reference: "AC-841205", kind: "delivered" },
  });

  it("posts to Expo on the orders channel and reads one ticket per message", async () => {
    const fetch = respond(200, {
      data: [
        { status: "ok", id: "t-1" },
        {
          status: "error",
          message: "not registered",
          details: { error: "DeviceNotRegistered" },
        },
      ],
    });

    const tickets = await new ExpoPushSender().send([message("a"), message("b")]);

    expect(tickets).toEqual([
      { ok: true, ticketId: "t-1" },
      { ok: false, error: "DeviceNotRegistered", message: "not registered" },
    ]);

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://exp.host/--/api/v2/push/send");
    const sent = JSON.parse(init.body as string) as Record<string, unknown>[];
    expect(sent[0]).toMatchObject({ to: "a", channelId: ORDER_CHANNEL_ID, priority: "high" });
    expect(new Headers(init.headers).get("authorization")).toBeNull();
  });

  it("sends the access token when the project requires one", async () => {
    const fetch = respond(200, { data: [{ status: "ok", id: "t-1" }] });

    await new ExpoPushSender("secret-token").send([message("a")]);

    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer secret-token");
  });

  it("throws when Expo refuses the request as a whole, so it is retried", async () => {
    respond(503, { errors: [{ code: "INTERNAL_SERVER_ERROR" }] });

    await expect(new ExpoPushSender().send([message("a")])).rejects.toThrow("503");
  });

  it("throws when the tickets do not line up with what was sent", async () => {
    respond(200, { data: [] });

    await expect(new ExpoPushSender().send([message("a")])).rejects.toThrow("0 tickets");
  });

  it("splits more than a hundred messages into batches", async () => {
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      const batch = JSON.parse(init.body as string) as unknown[];
      return new Response(
        JSON.stringify({ data: batch.map((_, index) => ({ status: "ok", id: `t-${index}` })) }),
      );
    });
    vi.stubGlobal("fetch", fetch);

    const tickets = await new ExpoPushSender().send(
      Array.from({ length: 150 }, (_, index) => message(`p-${index}`)),
    );

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(tickets).toHaveLength(150);
  });

  it("reads receipts, leaving out ones that are not ready", async () => {
    respond(200, {
      data: {
        "t-1": { status: "ok" },
        "t-2": { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } },
      },
    });

    const receipts = await new ExpoPushSender().receipts(["t-1", "t-2", "t-3"]);

    expect(receipts.get("t-1")).toEqual({ ok: true });
    expect(receipts.get("t-2")).toEqual({
      ok: false,
      error: "DeviceNotRegistered",
      message: "gone",
    });
    expect(receipts.has("t-3")).toBe(false);
  });
});
