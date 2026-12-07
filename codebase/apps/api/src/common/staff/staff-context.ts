import { ForbiddenException, createParamDecorator } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Permission, Role } from "@app/contracts";

/**
 * Who a staff request is acting as.
 *
 * Deliberately not the full `Staff` contract: a handler needs the identity to
 * freeze onto history and the switches to check, and nothing else. Keeping it
 * small means the eventual token payload is small too.
 *
 * `name` is carried rather than looked up because `OrderEvent.byName` is
 * frozen at write time — history must still read "Acknowledged by Sam" after
 * the account is renamed or deactivated.
 */
export interface StaffContext {
  readonly staffId: string;
  readonly name: string;
  readonly role: Role;
  readonly permissions: readonly Permission[];
  /**
   * The divisions this person works with, or null for all of them. Always
   * null for an Administrator. Read through division-access.ts.
   */
  readonly divisions: readonly string[] | null;
  /**
   * The sign-in this request runs under. Every history row written for a
   * staff action records it, so a change can be tied to a session and from
   * there to a device and an address. Null only outside HTTP, where there is
   * no session: the test harness, never a real request.
   */
  readonly sessionId: string | null;
  /** The described device ("Chrome on macOS") and the address it came from. */
  readonly device: string;
  readonly ip: string;
}

/** The request property StaffGuard sets and the decorator below reads. */
export interface StaffRequest {
  staff?: StaffContext;
}

/**
 * Reads the acting staff member in a controller: `@ActingStaff() staff`.
 *
 * A parameter decorator rather than a request-scoped provider on purpose.
 * Injecting a REQUEST-scoped value makes every consumer request-scoped too,
 * and that spreads silently through the graph. Passing the context down as an
 * argument keeps services singletons and keeps "who is doing this" visible in
 * every signature that depends on it.
 */
export const ActingStaff = createParamDecorator(
  (_data: unknown, context: ExecutionContext): StaffContext => {
    const request = context.switchToHttp().getRequest<StaffRequest>();

    if (!request.staff) {
      // Reaching a handler without this means the guard was left off.
      throw new Error(
        "No acting staff on the request. Add @UseGuards(StaffGuard) to the controller.",
      );
    }

    return request.staff;
  },
);

export function can(staff: StaffContext, permission: Permission): boolean {
  return staff.permissions.includes(permission);
}

/**
 * The actor, as a history row freezes them.
 *
 * One spread for the five columns every history table carries under the
 * same names, so a writer cannot record who without also recording under
 * which sign-in and from what. The columns default to "" and null, which is
 * why this exists: a writer that copied an older snippet would record blanks
 * and nothing would fail.
 */
export function actor(staff: StaffContext) {
  return {
    byStaffId: staff.staffId,
    byName: staff.name,
    sessionId: staff.sessionId,
    device: staff.device,
    ip: staff.ip,
  };
}

/** The same for AddressVersion, whose actor columns are named changedBy. */
export function changedBy(staff: StaffContext) {
  return {
    changedById: staff.staffId,
    changedByName: staff.name,
    sessionId: staff.sessionId,
    device: staff.device,
    ip: staff.ip,
  };
}

/** Throws 403 unless the acting staff member holds the switch. */
export function requirePermission(
  staff: StaffContext,
  permission: Permission,
): void {
  if (!can(staff, permission)) {
    throw new ForbiddenException({
      code: "forbidden",
      message: `This account does not have the "${permission}" permission.`,
    });
  }
}

/**
 * Throws 403 unless the acting staff member holds at least one of them.
 *
 * The catalogue list is read by two different jobs: managing products, and
 * pricing a client's range from the picker that adds to it. Sales holds
 * `managePricing` and not `manageProducts`, so insisting on the latter would
 * leave them able to price a product they cannot find.
 */
export function requireAnyPermission(
  staff: StaffContext,
  permissions: readonly Permission[],
): void {
  if (permissions.some((permission) => can(staff, permission))) return;

  throw new ForbiddenException({
    code: "forbidden",
    message: `This account needs one of these permissions: ${permissions.join(", ")}.`,
  });
}

/**
 * Throws 403 unless the acting staff member holds one of the roles.
 *
 * A role is not a permission switch, and a handful of things in the spec are
 * tied to the role rather than to a switch, removing somebody's password for
 * one. It takes the set from @app/contracts rather than a literal, so the
 * admin deciding whether to offer an action and the API deciding whether to
 * allow it read the same rule. `doing` goes into the message so it says what
 * was refused rather than only that something was.
 */
export function requireRoleIn(
  staff: StaffContext,
  roles: ReadonlySet<Role>,
  doing: string,
): void {
  if (!roles.has(staff.role)) {
    const named = [...roles]
      .map((role) => `${/^[AEIOU]/.test(role) ? "an" : "a"} ${role}`)
      .join(" or ");
    throw new ForbiddenException({
      code: "forbidden",
      message: `Only ${named} can ${doing}.`,
    });
  }
}

/**
 * Decision D3 (agreed): delivery addresses may only be changed by an
 * Administrator, not by Sales (who can otherwise manage clients) or
 * Operations. A role check, not a permission switch, because it is not one.
 */
export function requireAddressAdministrator(staff: StaffContext): void {
  if (staff.role !== "Administrator") {
    throw new ForbiddenException({
      code: "forbidden",
      message: "Only an Administrator can change delivery addresses.",
    });
  }
}
