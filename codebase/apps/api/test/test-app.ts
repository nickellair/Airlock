import { Logger } from "nestjs-pino";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import type { App } from "supertest/types.js";
import type { Permission, Role } from "@app/contracts";
import { AppModule } from "../src/app.module.js";
import { ApiExceptionFilter } from "../src/common/errors/api-exception.filter.js";
import { ClientGuard, StaffGuard } from "../src/auth/session.guard.js";
import { PushSender } from "../src/notifications/push-sender.js";
import type { StaffContext } from "../src/common/staff/staff-context.js";
import { prisma } from "./prisma-test-client.js";
import { readFixtures } from "../prisma/seed/fixtures.js";

/**
 * The app under test.
 *
 * Every suite but one signs in by **overriding the guard**, not by going
 * through the sign-in flow. That is deliberate: a suite about exporting
 * products should fail when the export breaks, not when a sign-in code
 * expires, and authenticating in fifteen `beforeAll`s would make the auth
 * flow a dependency of every other test in the project.
 *
 * The override is explicit and visible in each file, so "this suite is not
 * testing authentication" is something you read rather than infer. The real
 * guard, the real codes and the real session lifetime are exercised by
 * `auth.e2e-spec.ts` against `startApp({ realGuard: true })`.
 *
 * The acting staff member is the seeded Administrator, resolved from the
 * database, so the ids frozen onto OrderEvent and ImportRun are real ones.
 */
/**
 * Read from the fixtures rather than written out again, so renaming the
 * account in one place does not leave a dozen specs asserting a ghost.
 */
export const ACTING = readFixtures().staff.find(
  (member) => member.role === "Administrator",
)!;

const SEEDED_ADMINISTRATOR = ACTING.email;

export interface TestApp {
  app: INestApplication<App>;
  http: App;
}

export async function startApp(
  options: {
    realGuard?: boolean;
    /**
     * Act as this staff member instead of the seeded Administrator. For
     * proving a refusal: a suite that only ever acts as the Administrator
     * cannot show that anyone is ever told no.
     */
    as?: StaffContext;
    /**
     * Sign every customer request in as this client.
     *
     * Stubs ClientGuard the way StaffGuard is stubbed above, and sets what
     * the real guard sets: the scope on the request, which is what
     * CLIENT_PRISMA filters by, and the session the request came under.
     * The session has to be a real row, because history rows reference it.
     */
    client?: { clientId: string; sessionId: string };
    /**
     * Send order notifications through this instead of the log adapter, so
     * a suite can see what would have reached a phone and decide what the
     * push service answers.
     */
    push?: PushSender;
  } = {},
): Promise<TestApp> {
  const builder = Test.createTestingModule({ imports: [AppModule] });

  if (!options.realGuard) {
    const staff = options.as ?? (await actingStaff());
    builder.overrideGuard(StaffGuard).useValue({
      canActivate: (context: {
        switchToHttp: () => { getRequest: () => { staff?: StaffContext } };
      }) => {
        context.switchToHttp().getRequest().staff = staff;
        return true;
      },
    });
  }

  if (options.client) {
    const { clientId, sessionId } = options.client;
    builder.overrideGuard(ClientGuard).useValue({
      canActivate: (context: {
        switchToHttp: () => {
          getRequest: () => { scope?: unknown; sessionId?: string };
        };
      }) => {
        const request = context.switchToHttp().getRequest();
        request.scope = { kind: "client", clientId };
        request.sessionId = sessionId;
        return true;
      },
    });
  }

  if (options.push) {
    builder.overrideProvider(PushSender).useValue(options.push);
  }

  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.useGlobalFilters(new ApiExceptionFilter(app.get(Logger)));
  await app.init();

  return { app, http: app.getHttpServer() };
}

async function actingStaff(): Promise<StaffContext> {
  const staff = await prisma.staff.findUnique({
    where: { email: SEEDED_ADMINISTRATOR },
    select: { id: true, name: true, role: true, permissions: true },
  });

  if (!staff) {
    throw new Error(
      `No staff account for ${SEEDED_ADMINISTRATOR}. Run \`pnpm db:seed\`.`,
    );
  }

  return {
    staffId: staff.id,
    name: staff.name,
    role: staff.role as Role,
    permissions: staff.permissions as Permission[],
    // No session: the guard is stubbed, so no sign-in ever happened.
    // The seeded Administrator, who always has every division.
    divisions: null,
    sessionId: null,
    device: "Test harness",
    ip: "",
  };
}
