import {
  Injectable,
  UnauthorizedException,
  createParamDecorator,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";
import type { Permission, Role, SessionUser } from "@app/contracts";
import type { StaffContext, StaffRequest } from "../common/staff/staff-context.js";
import type { Scope } from "../common/scope/client-scope.js";
import { AuthService } from "./auth.service.js";
import { callerIp, describeDevice } from "./device.js";

/** What the guard attaches, beyond the staff context handlers already read. */
export interface SessionRequest extends StaffRequest {
  sessionId?: string;
  sessionUser?: SessionUser;
  /** Set by ClientGuard only. ScopeModule reads it to build CLIENT_PRISMA. */
  scope?: Scope;
}

/**
 * The real guard. Reads a bearer token and attaches who it belongs to.
 *
 * It sets the same `request.staff` the development stand-in did, which is
 * why no controller or service changed when this replaced it: `StaffContext`
 * was always the shape a token would resolve to.
 *
 * A client's token is refused here rather than treated as a staff member
 * with no permissions. These are staff endpoints; a client reaching one is a
 * routing mistake or an attempt, and either way the answer is no — not an
 * empty list, which would look like "you have no clients" rather than "you
 * should not be asking".
 */
@Injectable()
export class StaffGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & SessionRequest>();
    const token = bearerToken(request);

    if (!token) throw unauthenticated();

    const session = await this.auth.resolve(token);
    if (!session) throw unauthenticated();

    if (session.user.kind !== "staff") {
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: "This is a staff endpoint.",
      });
    }

    const { staff } = session.user;

    request.sessionId = session.sessionId;
    request.staff = staffContextOf(staff, session.sessionId, request);

    return true;
  }
}

/**
 * The same, for the endpoints a session uses on itself: sign out, my
 * account, my history. Accepts a client's token as well as a staff member's,
 * because both have an account to sign out of.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & SessionRequest>();
    const token = bearerToken(request);

    if (!token) throw unauthenticated();

    const session = await this.auth.resolve(token);
    if (!session) throw unauthenticated();

    request.sessionId = session.sessionId;

    if (session.user.kind === "staff") {
      const { staff } = session.user;
      request.staff = staffContextOf(staff, session.sessionId, request);
    }

    // Stored for the handlers that need the whole user, not just the staff
    // context — /auth/me answers for a client too.
    (request as { sessionUser?: unknown }).sessionUser = session.user;

    return true;
  }
}

/**
 * The customer-facing guard.
 *
 * Accepts a client's token only, and does the one thing the other two do not:
 * it puts a `Scope` on the request. That is what ScopeModule reads to build
 * CLIENT_PRISMA, and until this existed scope.module.ts was right to say its
 * only producer was "a test or a development stub". This is the real one.
 *
 * A staff token is refused rather than quietly scoped to nothing. Acme staff
 * have their own API, and a staff member arriving on a customer route is a
 * routing mistake rather than a permission question. Refusing also keeps the
 * invariant ScopeModule relies on: a request either carries a client scope or
 * never reaches a customer handler at all.
 */
@Injectable()
export class ClientGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & SessionRequest>();
    const token = bearerToken(request);

    if (!token) throw unauthenticated();

    const session = await this.auth.resolve(token);
    if (!session) throw unauthenticated();

    if (session.user.kind !== "client") {
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: "This is a customer endpoint.",
      });
    }

    request.sessionId = session.sessionId;
    request.sessionUser = session.user;
    request.scope = { kind: "client", clientId: session.user.client.id };

    return true;
  }
}

/**
 * The acting staff member, as every history row will freeze them.
 *
 * One builder for both guards, so a write made through a session endpoint
 * records the same sign-in and device as one made through a staff endpoint.
 * The admin calls from its own server and forwards the person's browser agent
 * and address, so these describe the person rather than the Next container.
 */
function staffContextOf(
  staff: {
    id: string;
    name: string;
    role: string;
    permissions: string[];
    divisions: readonly string[] | null;
  },
  sessionId: string,
  request: Request,
): StaffContext {
  return {
    staffId: staff.id,
    name: staff.name,
    role: staff.role as Role,
    permissions: staff.permissions as Permission[],
    divisions: staff.divisions,
    sessionId,
    device: describeDevice(request.headers["user-agent"] ?? ""),
    ip: callerIp(request.headers, request.ip),
  };
}

/**
 * The token, from the Authorization header.
 *
 * Header rather than cookie, and deliberately so: the API serves two clients
 * on two origins — a Next server and a React Native app — and neither can
 * rely on a cookie reaching it. The admin keeps the token in an HttpOnly
 * cookie on *its* origin and forwards it as a bearer; the mobile app keeps
 * it in secure storage. The API never sets a cookie, so there is no CSRF
 * surface on it at all.
 */
function bearerToken(request: Request): string | null {
  const header = request.headers.authorization;
  if (!header) return null;

  const [scheme, value] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !value) return null;

  return value.trim() || null;
}

function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: "unauthenticated",
    message: "Sign in to continue.",
  });
}

/** `@CurrentSession() session` — the session id, for signing out. */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<SessionRequest>();

    if (!request.sessionId) {
      throw new Error(
        "No session on the request. Add @UseGuards(SessionGuard) to the controller.",
      );
    }

    return request.sessionId;
  },
);

/**
 * `@CurrentClient() clientId` — the signed-in client, taken from the scope.
 *
 * The only sanctioned way for a customer handler to learn which client it is
 * acting for. Never from a path or body parameter: that is the difference
 * between a client reading their own orders and reading anyone's.
 */
export const CurrentClient = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const { scope } = context.switchToHttp().getRequest<SessionRequest>();

    if (!scope || scope.kind !== "client") {
      throw new Error(
        "No client scope on the request. Add @UseGuards(ClientGuard) to the controller.",
      );
    }

    return scope.clientId;
  },
);

/** `@CurrentUser() user` — staff or client, for the endpoints that serve both. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<{ sessionUser?: unknown }>();

    if (!request.sessionUser) {
      throw new Error(
        "No session user on the request. Add @UseGuards(SessionGuard) to the controller.",
      );
    }

    return request.sessionUser;
  },
);
