# Order notifications: high-level design

**Status:** decided 26 Nov 2026: A1, B2 and C1, on Android and iOS. Updated for three order
statuses on 10 Dec 2026 · **Decision it serves:** push notifications for every stage of an
order, decided 26 Nov 2026

> This page was written when Azure was the deployment target, and it weighs Azure services
> as options. The Azure infrastructure has since been removed. The choices recorded here
> still stand.

This page compares the ways to deliver a push notification for every stage of an order and
records the one chosen. It stops at the level of boxes and arrows.

## 1. Where we are starting from

Nothing is pushed today, and nothing polls. Verified against the code on 25 Nov 2026:

| Area | Today |
| --- | --- |
| How the app learns of a change | Only when the order list is fetched: on opening the Orders tab or pulling to refresh |
| Revision notice | Full-screen, once per device, driven by a `revised` entry in the order's history |
| "Seen" | A flag in the phone's secure storage. The server records nothing |
| Push | No `expo-notifications`, no Firebase project, no device-token table |
| Background work in the API | One daily timer (assistant retention). No queue, no outbox, no scheduler |
| Azure messaging | None. No Service Bus, Notification Hubs, Web PubSub or Event Grid |
| Order emails | None |

```mermaid
flowchart LR
  subgraph Admin["Admin panel"]
    A1["Staff advances or revises an order"]
  end
  subgraph API["API (Container App, 1 to 2 replicas)"]
    S["OrdersService.advance"]
    DB[("Postgres<br/>Order + OrderEvent")]
  end
  subgraph Phone["Customer app"]
    Q["Orders list fetch<br/>(only when opened or pulled)"]
    N["Full-screen revision notice"]
  end
  A1 --> S --> DB
  Q -- "GET /me/orders" --> DB
  Q --> N
  X["Client who does not open the app"]:::gap -.-x Q
  classDef gap stroke-dasharray: 4 3
```

## 2. What has to be true when this is done

| # | Requirement |
| --- | --- |
| R1 | A push reaches every phone signed in to the client's account for each stage: placed, acknowledged, acknowledged with changes, delivered |
| R2 | It arrives with the app closed, within seconds of the step |
| R3 | Tapping it opens that order |
| R4 | A step is never blocked, slowed or failed by a notification problem |
| R5 | The same step never notifies twice, including with two API replicas and a retried request |
| R6 | Both ways an order moves are covered: the admin panel and the Orders import |
| R7 | The API records that a notification was sent, so staff can be shown it |
| R8 | The existing in-app revision notice keeps working, with or without push permission |
| R9 | Android and iOS both, from one integration |

**Not in this design:** staff alerts, marketing or announcement pushes, order emails, SMS
and WhatsApp, and an in-app notification inbox. The order's own history already lists every
change.

### The notifications

| Stage | Trigger in the API | Proposed text |
| --- | --- | --- |
| Placed | `OrdersService.place` | "We have your order AC-841205. Acme will confirm it shortly." |
| Acknowledged | `advance` to `acknowledged`, or the import filling an SO number | "Acme has confirmed your order AC-841205." |
| Acknowledged with changes | `advance` with a revision | "Acme changed your order AC-841205. Tap to see what is different." |
| Delivered | `advance` to `delivered` | "Your order AC-841205 has been delivered." |

There was a fifth, "On its way", for the Dispatched status. It went with that status on
10 Dec 2026.

## 3. The three choices

Every design here has the same three parts. Each is chosen independently.

```mermaid
flowchart LR
  T["Order step commits"] --> B{{"Choice B<br/>How the send is<br/>taken off the request"}}
  B --> P{{"Choice A<br/>Who talks to<br/>Google's push service"}}
  P --> F["Firebase Cloud Messaging<br/>(required by every option)"]
  F --> D["Phone"]
  D --> C{{"Choice C<br/>How an open app<br/>refreshes itself"}}
```

One thing is not a choice. **Android push always ends at Firebase Cloud Messaging, and iOS
push always ends at Apple's push service (APNs).** Azure replaces neither. So every option
needs a Firebase project and its `google-services.json` in the app, an Apple push key, and
new native builds. Push does not work in Expo Go on Android.

```mermaid
flowchart LR
  API["API"] --> EXPO["Expo Push Service"]
  EXPO --> FCM["Firebase Cloud Messaging"] --> AND["Android phone"]
  EXPO --> APNS["Apple Push Notification service"] --> IOS["iPhone"]
  K1["Firebase service-account key<br/>uploaded to EAS"] -.-> EXPO
  K2["APNs key (.p8)<br/>uploaded to EAS"] -.-> EXPO
```

With A1, both platforms share one token format and one send call. The API never holds a
Firebase or Apple credential.

### Choice A · Who talks to Google's push service

| | A1 · Expo Push Service | A2 · Azure Notification Hubs | A3 · Firebase directly |
| --- | --- | --- | --- |
| What it is | Expo's hosted relay. The API posts JSON over HTTPS | Azure's push broker. The API calls the hub, the hub calls Firebase | The API calls Firebase's HTTP API itself |
| New Azure resource | None | Namespace and hub, deployed by hand with Owner | None |
| New secret in the API | None required (an optional access token) | Hub connection string, or a role assignment | Firebase service-account key |
| Where Firebase credentials live | Uploaded once to the EAS project | Stored in the hub | In the API's secrets |
| App-side library | `expo-notifications` | `expo-notifications` for the token, then a registration call | `expo-notifications` |
| Cost | Free | Free tier: 500 devices, 1M pushes a month. Then paid | Free |
| Adding iOS later | Upload an Apple key to EAS. No API change | Add Apple credentials to the hub. No API change | Second integration, or Firebase for both |
| Delivery receipts | Yes, per notification, polled | Per-send telemetry on paid tiers only | Per-send response |
| Token clean-up | Receipt says `DeviceNotRegistered` | Hub prunes its own registrations | Response says unregistered |
| Lock-in | Expo's token format. Moving off means re-registering devices | Azure | Firebase |
| Risks on this project | A third-party relay outside Azure | Free Trial subscription, provider registration, Owner-only deploy, region to confirm for UAE North | Most code to write: auth, batching, retries |
| Time to first push | Shortest | Longest | Middle |

```mermaid
flowchart TB
  subgraph A1["A1 · Expo Push Service"]
    direction LR
    a1api["API"] -- "HTTPS, JSON" --> a1expo["Expo Push"] --> a1fcm["FCM"] --> a1p["Phone"]
  end
  subgraph A2["A2 · Azure Notification Hubs"]
    direction LR
    a2api["API"] -- "SDK" --> a2hub["Notification Hub<br/>(new, Owner deploy)"] --> a2fcm["FCM"] --> a2p["Phone"]
  end
  subgraph A3["A3 · Firebase directly"]
    direction LR
    a3api["API<br/>+ service-account key"] -- "FCM HTTP v1" --> a3fcm["FCM"] --> a3p["Phone"]
  end
```

**Recommendation: A1, behind a port.** It is the fastest by a wide margin, costs nothing,
and adds no Azure resource to a subscription where every resource is deployed by hand. The
sender is written as a `PushSender` port with an adapter chosen at boot, the way
`MailSender` and `PhotoStorage` already are, so moving to Notification Hubs later is one
new adapter and a token re-registration, not a redesign. Notification Hubs earns its place
when there are segments, scheduled campaigns or many thousands of devices. An order update
to one account's phones needs none of that.

### Choice B · How the send is taken off the request

A staff member pressing "Acknowledge" must not wait on, or fail because of, a push provider.

| | B1 · Send after commit, in the request | B2 · Outbox table, worked by the API | B3 · Azure Service Bus and a worker |
| --- | --- | --- | --- |
| How | Call the sender once the transaction has committed, without awaiting it | The step writes a "to notify" row in the same transaction. A loop in the API picks rows up and sends | The step publishes a message. A separate consumer sends |
| New Azure resource | None | None | Service Bus namespace, and a consumer app or Function |
| Survives an API restart mid-send | No. The notification is lost | Yes. The row is still there | Yes |
| Retries | None | Yes, with backoff, recorded on the row | Yes, built in, with a dead-letter queue |
| Cannot lose a notification for a committed step | No | Yes. Same transaction as the step | Only with an outbox as well, or the publish can fail after commit |
| Record that it was sent (R7) | Would need a table anyway | The row is the record | Would need a table anyway |
| Two replicas | Safe | Safe with `FOR UPDATE SKIP LOCKED` | Safe |
| Latency | Immediate | About one to two seconds (poll interval) | About a second |
| Fits what exists | Like today's mail sends | New pattern, small, all in Postgres | New service, new deploy, new failure mode |

```mermaid
flowchart TB
  subgraph B1["B1 · After commit"]
    direction LR
    b1s["Step commits"] --> b1f["fire and forget"] --> b1p["Push sender"]
    b1f -. "restart here loses it" .-> b1x(("lost"))
  end
  subgraph B2["B2 · Outbox in Postgres"]
    direction LR
    b2s["Step + outbox row<br/>one transaction"] --> b2t[("notification_outbox")]
    b2w["Dispatcher loop<br/>in each API replica"] -- "claim, SKIP LOCKED" --> b2t
    b2w --> b2p["Push sender"]
    b2p -- "sent / failed / retry at" --> b2t
  end
  subgraph B3["B3 · Service Bus"]
    direction LR
    b3s["Step commits"] --> b3q["Service Bus queue<br/>(new)"] --> b3c["Consumer<br/>(new app)"] --> b3p["Push sender"]
  end
```

**Recommendation: B2.** It is the only option that cannot drop a notification for a step
that happened, and its table doubles as the record R7 asks for. It needs no Azure resource.
Service Bus is the right answer at a volume and team size this product does not have, and
it still needs an outbox to be correct.

### Choice C · How an open app refreshes itself

A push tells a closed app. An app that is open on the Orders tab should also update without
a pull-to-refresh.

| | C1 · Refetch on push and on return to foreground | C2 · Polling | C3 · Azure Web PubSub |
| --- | --- | --- | --- |
| How | The notification listener invalidates the orders queries. React Query is wired to `AppState` so returning to the app refetches | Refetch every N seconds while the Orders screens are open | A live socket per open app |
| New infrastructure | None | None | New Azure resource and a token endpoint |
| Works with push permission denied | Refetch on foreground still does | Yes | Yes |
| Cost | None | Constant API load from idle phones | Per connection |
| Freshness | As fast as the push | Up to N seconds late | Instant |

**Recommendation: C1.** The push is already the signal. Wiring the missing foreground
refetch also fixes a gap that exists today, and it covers a client who refused the
permission.

## 4. Recommended design

```mermaid
flowchart LR
  subgraph Admin["Admin panel"]
    ADV["Advance or revise"]
    IMP["Orders import"]
    HIST["Order panel history<br/>shows 'Client notified'"]
  end

  subgraph API["API (Container App)"]
    OS["OrdersService<br/>place / advance"]
    OI["Orders importer"]
    REG["Device registration<br/>PUT and DELETE /me/devices"]
    DISP["Notification dispatcher<br/>(loop, each replica)"]
    PORT["PushSender port"]
    EXPOA["Expo adapter"]
    LOGA["Log adapter<br/>(local, tests)"]
  end

  subgraph PG["Postgres"]
    OE[("Order, OrderEvent")]
    OB[("notification_outbox")]
    DEV[("client_device")]
  end

  subgraph Ext["Outside Azure"]
    EXPO["Expo Push Service"]
    FCM["Firebase Cloud Messaging"]
  end

  subgraph Phone["Customer app (Android and iOS)"]
    PERM["Ask permission,<br/>get push token"]
    RCV["Notification received"]
    TAP["Tap opens<br/>airlock://orders/AC-..."]
    RQ["Orders queries refetch"]
  end

  ADV --> OS
  IMP --> OI
  OS -- "one transaction" --> OE
  OS -- "one transaction" --> OB
  OI -- "one transaction" --> OE
  OI -- "one transaction" --> OB
  DISP -- "claim due rows" --> OB
  DISP -- "tokens for the client" --> DEV
  DISP --> PORT --> EXPOA --> EXPO --> FCM --> RCV
  PORT -.-> LOGA
  EXPO -- "receipts: delivered,<br/>or token no longer valid" --> DISP
  EXPO --> APNS["Apple push service"] --> RCV
  DISP -- "prune dead tokens" --> DEV
  PERM -- "on sign-in" --> REG --> DEV
  RCV --> RQ
  RCV --> TAP --> RQ
  OB --> HIST
```

### One step, end to end

```mermaid
sequenceDiagram
  autonumber
  actor Staff
  participant Admin as Admin panel
  participant API
  participant DB as Postgres
  participant Disp as Dispatcher (in API)
  participant Expo as Expo Push
  participant FCM
  participant App as Customer app

  Staff->>Admin: Mark as delivered
  Admin->>API: POST /orders/AC-841205/advance
  API->>DB: BEGIN, update Order (compare-and-swap)
  API->>DB: insert OrderEvent
  API->>DB: insert outbox row, unique on the event
  API->>DB: COMMIT
  API-->>Admin: 200, order delivered
  Note over API,Admin: The request ends here. Nothing below can fail it.
  Disp->>DB: claim due rows (SKIP LOCKED)
  Disp->>DB: read the client's device tokens
  Disp->>Expo: send to each token
  Expo->>FCM: deliver
  FCM->>App: "Your order AC-841205 has been delivered."
  Disp->>DB: mark sent, keep ticket ids
  App->>API: GET /me/orders (refetch)
  Disp->>Expo: later, fetch receipts
  Expo-->>Disp: delivered, or DeviceNotRegistered
  Disp->>DB: prune the dead token
```

### What changes where

| Surface | Change |
| --- | --- |
| Contracts | Notification kinds and text per stage, shared by API and app. Device registration schema |
| API | Outbox written inside `place`, `advance` and the importer's transaction. Dispatcher loop. `PushSender` port with Expo and log adapters. Device registration for clients, a third sanctioned client write. Tokens removed on sign-out and when a session is revoked |
| Database | Two tables: registered devices per client, and the outbox. Both classified as client-owned for the scope check |
| Mobile | `expo-notifications`, Firebase config, permission prompt, token registration after sign-in, tap handling into the order, foreground refetch. New Android and iOS builds |
| Admin | The order panel's history shows that the client was notified for each step |
| Infra | No new Azure resource. One optional secret (Expo access token). Outbound HTTPS to Expo already allowed |
| Wiki | Product pages updated once wording is agreed. Delivery route recorded on this page |

## 5. Risks that hold for every option

- **Firebase project ownership.** Somebody has to create it, and it should belong to whoever
  runs the deployment, not to a developer's personal account. This is the one external
  prerequisite.
- **Expo's push service is outside the network.** A deployment with no outbound connection
  cannot reach it. There, `PUSH_SENDER=log` selects the log adapter and the in-app notices
  carry every change on their own.
- **Push cannot be tested in Expo Go.** Every test needs a development or release build on a device or an
  emulator with Google Play services.
- **Permission can be refused.** iOS and Android 13 and later ask the user. A refusal must leave the
  app fully working, which is why the in-app notices stay.
- **The Orders import has no compare-and-swap** today. Two imports racing could both think
  they acknowledged an order. The outbox is unique per event, which bounds the damage to
  what the history already shows, but the import should gain the same guard as `advance`.
- **Shared phones.** A token belongs to the session that registered it. Signing out has to
  remove it, or the next person to sign in on that phone gets the last client's orders.
- **A push is not proof of reading.** "Sent" and "delivered to the device" can be recorded.
  "Read" cannot.

## 6. Decisions

| # | Decision | Outcome |
| --- | --- | --- |
| 1 | Who talks to Firebase and APNs | ✅ A1 · Expo Push Service, behind a port |
| 2 | How sends leave the request | ✅ B2 · Outbox in Postgres |
| 3 | How an open app refreshes | ✅ C1 · Refetch on push and on foreground |
| 4 | Platforms | ✅ Android and iOS together |
| 5 | Admin panel shows "Client notified" | ❓ Open. The outbox records it either way |

## 7. iOS specifics

- Built by EAS in the cloud, so the local Xcode version does not matter.
- `expo-notifications` adds the push entitlement to the build. EAS creates or reuses the
  APNs key during `eas credentials` or the first iOS build.
- Test installs use ad hoc distribution: each tester's iPhone is registered with
  `eas device:create` before the build, or the build will not install on it.
- iOS asks for permission the first time. The prompt is shown after sign-in, not at launch,
  so the client knows what it is for.

## 8. What is built, and what still needs credentials

Built on 26 Nov 2026:

| Where | What |
| --- | --- |
| `packages/contracts/src/notification.ts` | The kinds (placed, acknowledged, revised, delivered), their wording, the tap payload and the device registration schema |
| `apps/api/prisma/migrations/*_add_order_notifications` | `ClientDevice` (one per session) and `OrderNotification` (the queue, unique per history entry) |
| `apps/api/src/notifications/` | `PushSender` port with Expo and log adapters, `NotificationDispatcher`, `DevicesService` |
| `OrdersService.place`, `advance`, the Orders importer | Queue the notification inside the same write as the history entry |
| `PUT` and `DELETE /me/devices` | A phone registers or removes itself. Signing out deletes it too |
| `apps/mobile/src/lib/notifications.ts` | Permission, token registration, banner while open, tap opens the order |
| `apps/mobile/src/app/_layout.tsx` | Returning to the app refetches, and orders always refetch |

The API sends through Expo in production with no new setting, and logs everywhere else.
`PUSH_SENDER=expo` makes a local API send for real.

Nothing reaches a phone until these are in place:

1. **Firebase (Android).** Create a Firebase project with an Android app for
   `com.example.airlock`. Download `google-services.json` and add it to the EAS project
   as a file environment variable named `GOOGLE_SERVICES_JSON`, visible to the `uat`
   profile. Then create a service-account key for FCM v1 and upload it with
   `eas credentials` under Android, Push Notifications.
2. **Apple (iOS).** An Apple Developer account. `eas credentials` under iOS
   creates the APNs key and the ad hoc provisioning profile. Register each tester's iPhone
   with `eas device:create` before building.
3. **Build both.** `eas build --platform all --profile uat`. Expo Go cannot receive these
   notifications on either platform.
