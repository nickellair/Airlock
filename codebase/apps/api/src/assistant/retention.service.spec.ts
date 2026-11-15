import type { ConfigService } from "@nestjs/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../config/env.js";
import type { AssistantTurnStore } from "./assistant-turn.store.js";
import { AssistantRetentionService } from "./retention.service.js";

/**
 * The sweep that deletes old assistant turns runs on a timer inside the API.
 *
 * It is the only scheduled thing in the system, and it is switched off under
 * test, so without these nothing would ever run the timer the way production
 * does. What the sweep deletes is tested against the database elsewhere.
 */
const DAY_MS = 86_400_000;

const serviceIn = (NODE_ENV: Env["NODE_ENV"], deleteExpired = vi.fn(async () => 0)) => {
  const store = { deleteExpired } as unknown as AssistantTurnStore;
  const config = { get: () => NODE_ENV } as unknown as ConfigService<Env, true>;
  return { service: new AssistantRetentionService(store, config), deleteExpired };
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the retention sweep's timer", () => {
  it("sweeps once on start and once a day after", async () => {
    const { service, deleteExpired } = serviceIn("production");

    service.onApplicationBootstrap();
    expect(deleteExpired).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(DAY_MS - 1);
    expect(deleteExpired).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(deleteExpired).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(DAY_MS);
    expect(deleteExpired).toHaveBeenCalledTimes(3);

    service.onApplicationShutdown();
  });

  it("stops when the application stops", async () => {
    const { service, deleteExpired } = serviceIn("production");

    service.onApplicationBootstrap();
    service.onApplicationShutdown();
    await vi.advanceTimersByTimeAsync(3 * DAY_MS);

    expect(deleteExpired).toHaveBeenCalledTimes(1);
    expect(service.scheduled).toBe(false);
  });

  it("does not start under test", () => {
    const { service, deleteExpired } = serviceIn("test");

    service.onApplicationBootstrap();

    expect(deleteExpired).not.toHaveBeenCalled();
    expect(service.scheduled).toBe(false);
  });

  it("survives a sweep that fails, and tries again the next day", async () => {
    const deleteExpired = vi
      .fn<() => Promise<number>>()
      .mockRejectedValueOnce(new Error("connection refused"))
      .mockResolvedValue(4);
    const { service } = serviceIn("production", deleteExpired);

    service.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);
    expect(await service.sweep()).toBe(4);

    await vi.advanceTimersByTimeAsync(DAY_MS);
    expect(deleteExpired).toHaveBeenCalledTimes(3);

    service.onApplicationShutdown();
  });
});
