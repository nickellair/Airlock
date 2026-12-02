import { useEffect } from "react";
import { Platform } from "react-native";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
// Named, not off the namespace: it is re-exported through a types module that
// eslint's namespace check cannot follow, though the runtime value is there.
import { AndroidImportance } from "expo-notifications";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  orderNotificationDataSchema,
  type OrderNotificationData,
} from "@app/contracts";
import { apiRequest } from "@/lib/api/client";
import { usesApi } from "@/lib/config";

/**
 * Order push notifications, on the phone.
 *
 * Decided 26 Nov 2026: Acme pushes a notification for every stage of an order,
 * on Android and iOS, through Expo's push service. This file is everything the
 * app does about it: asks permission, hands the API this phone's token, opens
 * the order a notification is tapped on, and refreshes the orders whenever
 * one arrives. See wiki/engineering/notifications-hld.md.
 *
 * Nothing here is required for the app to work. A client who refuses the
 * permission, or a build without Firebase, still sees every change the next
 * time the orders load, and the revision takeover still shows. Every failure
 * is swallowed for that reason: a notification problem must never become an
 * app problem.
 */

/**
 * The Android channel every order notification is posted to. The API names
 * the same id when it sends (ORDER_CHANNEL_ID in expo-push-sender.ts), so a
 * phone that has not created it yet falls back to the default channel rather
 * than dropping the notification.
 */
const ORDER_CHANNEL_ID = "orders";

/**
 * Whether this build can receive pushes at all.
 *
 * Not in the offline demo, which has no session to register against, and not
 * in Expo Go, which dropped remote notifications on Android in SDK 53 and
 * cannot receive this project's pushes on iOS either. A development build or
 * the UAT build is needed.
 *
 * Expo Go is detected the way expo-notifications itself detects it, so the
 * two cannot disagree. An earlier check on executionEnvironment let Expo Go
 * through, and the library then threw on Android as soon as a client signed
 * in. That value also reads "storeClient" in a development build, which would
 * have switched pushes off exactly where they are meant to be tested.
 */
const pushAvailable = usesApi && Platform.OS !== "web" && !isRunningInExpoGo();

/**
 * Show a notification that arrives while the app is open, too. The banner is
 * how a client looking at the Shop learns an order moved; without it the push
 * would arrive silently and only the refetch below would show anything.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** The order a notification is about, or null for anything else. */
export function orderFromNotification(
  notification: Notifications.Notification,
): OrderNotificationData | null {
  const parsed = orderNotificationDataSchema.safeParse(
    notification.request.content.data,
  );
  return parsed.success ? parsed.data : null;
}

/**
 * Ask for permission, then give the API this phone's token.
 *
 * Asked after sign-in rather than at launch, so the prompt arrives when the
 * client can tell what it is for. Once refused, the phone does not ask again
 * and nor does this; the client changes it in their phone's settings, and the
 * next launch registers then.
 */
async function register(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ORDER_CHANNEL_ID, {
      name: "Order updates",
      description: "When Acme confirms, changes, dispatches or delivers an order.",
      importance: AndroidImportance.HIGH,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status === "undetermined") {
    ({ status } = await Notifications.requestPermissionsAsync());
  }

  if (status !== "granted") {
    // The API may still hold a token from when this phone allowed them.
    await apiRequest("/me/devices", { method: "DELETE" });
    return;
  }

  const projectId: unknown = Constants.expoConfig?.extra?.eas?.projectId;
  const token = await Notifications.getExpoPushTokenAsync(
    typeof projectId === "string" ? { projectId } : undefined,
  );

  await send(token.data);
}

async function send(token: string): Promise<void> {
  await apiRequest("/me/devices", {
    method: "PUT",
    body: { token, platform: Platform.OS === "ios" ? "ios" : "android" },
  });
}

/** Responses already acted on, so a remount does not open the order again. */
const handled = new Set<string>();

/**
 * Wires notifications into the signed-in app.
 *
 * Mounted in the tabs layout, like the revision alert, so a tap has a
 * mounted tab tree to open the order inside, and so nothing registers before
 * there is a session to register against.
 */
export function useOrderNotifications(): void {
  const queryClient = useQueryClient();
  const lastResponse = Notifications.useLastNotificationResponse();

  // Registration, and again whenever the operating system rotates the token.
  useEffect(() => {
    if (!pushAvailable) return;

    register().catch(() => {});

    const rotated = Notifications.addPushTokenListener(() => {
      // The listener hands over the device token, not the Expo one, so ask
      // for the Expo token again rather than sending what arrived.
      register().catch(() => {});
    });

    return () => rotated.remove();
  }, []);

  // An order moved while the app is open: show it without a pull to refresh.
  useEffect(() => {
    if (!pushAvailable) return;

    const received = Notifications.addNotificationReceivedListener((notification) => {
      if (orderFromNotification(notification)) {
        void queryClient.invalidateQueries({ queryKey: ["orders"] });
      }
    });

    return () => received.remove();
  }, [queryClient]);

  // A notification was tapped, including the one that launched the app.
  useEffect(() => {
    if (!pushAvailable || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

    const id = lastResponse.notification.request.identifier;
    if (handled.has(id)) return;
    handled.add(id);

    const order = orderFromNotification(lastResponse.notification);
    if (!order) return;

    void queryClient.invalidateQueries({ queryKey: ["orders"] });
    // withAnchor for the reason revision-notice.tsx gives: it puts the orders
    // list underneath, so back from the order lands on the list.
    router.push(`/orders/${order.reference}`, { withAnchor: true });
  }, [lastResponse, queryClient]);
}
