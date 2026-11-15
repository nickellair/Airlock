import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DAY_MS } from "../common/business-day.js";
import type { Env } from "../config/env.js";
import { AssistantTurnStore } from "./assistant-turn.store.js";

/**
 * Deletes assistant turns once they are older than the retention period.
 *
 * Inside the API, on a timer: once when it starts and once a day after. The
 * runtime image has no script runner and nothing else here is scheduled, so
 * a job outside the process would mean new infrastructure for one delete.
 * With two replicas both run it, which is harmless, because deleting what is
 * already gone deletes nothing.
 *
 * Off under test, so a suite that writes old rows on purpose keeps them
 * until it asks for the sweep.
 */
@Injectable()
export class AssistantRetentionService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(AssistantRetentionService.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly store: AssistantTurnStore,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get("NODE_ENV", { infer: true }) === "test") return;

    void this.sweep();
    this.timer = setInterval(() => void this.sweep(), DAY_MS);
    // The sweep must never be what keeps a stopping process alive.
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  /** True while the daily timer is running. */
  get scheduled(): boolean {
    return this.timer !== undefined;
  }

  /** Never throws: a failed sweep is logged and tried again tomorrow. */
  async sweep(now: Date = new Date()): Promise<number> {
    try {
      const deleted = await this.store.deleteExpired(now);
      if (deleted > 0) {
        this.logger.log({ msg: "assistant turns deleted by retention", deleted });
      }
      return deleted;
    } catch (error) {
      this.logger.error({ msg: "assistant retention sweep failed", err: error });
      return 0;
    }
  }
}
