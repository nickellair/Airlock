import {
  Injectable,
  UnauthorizedException,
  createParamDecorator,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";
import type { Permission, Role } from "@app/contracts";
import type { StaffContext, StaffRequest } from "../common/staff/staff-context.js";
import { AuthService } from "./auth.service.js";

/** What the guard attaches, beyond the staff context handlers already read. */
export interface SessionRequest extends StaffRequest {
  sessionId?: string;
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
    request.staff = {
      staffId: staff.id,
      name: staff.name,
      role: staff.role as Role,
      permissions: staff.permissions as Permission[],
    } satisfies StaffContext;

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
      request.staff = {
        staffId: staff.id,
        name: staff.name,
        role: staff.role as Role,
        permissions: staff.permissions as Permission[],
      };
    }

    // Stored for the handlers that need the whole user, not just the staff
    // context — /auth/me answers for a client too.
    (request as { sessionUser?: unknown }).sessionUser = session.user;

    return true;
  }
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

/** `@CurrentUser() user` — staff or client, for the endpoints that serve both. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context
      .switchToHttp()
      .getRequest<{ sessionUser?: unknown }>();

    if (!request.sessionUser) {
      throw new Error(
        "No session user on the request. Add @UseGuards(SessionGuard) to the controller.",
      );
    }

    return request.sessionUser;
  },
);
