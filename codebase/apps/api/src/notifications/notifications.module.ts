import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config/env.js";
import { DevicesService } from "./devices.service.js";
import { ExpoPushSender } from "./expo-push-sender.js";
import { LogPushSender } from "./log-push-sender.js";
import { NotificationDispatcher } from "./notification-dispatcher.service.js";
import { PushSender } from "./push-sender.js";

/**
 * Order push notifications.
 *
 * The sender is picked once, at boot, like MailSender: Expo in production and
 * the log everywhere else, unless PUSH_SENDER says otherwise. Writing the
 * queue needs nothing from here; a step writes its row through Prisma in its
 * own transaction. See queue.ts.
 */
@Module({
  providers: [
    {
      provide: PushSender,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const chosen =
          config.get("PUSH_SENDER", { infer: true }) ??
          (config.get("NODE_ENV", { infer: true }) === "production" ? "expo" : "log");

        return chosen === "expo"
          ? new ExpoPushSender(config.get("EXPO_ACCESS_TOKEN", { infer: true }))
          : new LogPushSender();
      },
    },
    NotificationDispatcher,
    DevicesService,
  ],
  exports: [DevicesService, NotificationDispatcher],
})
export class NotificationsModule {}
