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
 * Throws 403 unless the acting staff member holds the role.
 *
 * A role is not a permission switch, and a handful of things in the spec are
 * tied to the role rather than to a switch — removing somebody's password,
 * for one. `doing` goes into the message so it says what was refused rather
 * than only that something was.
 */
export function requireRole(
  staff: StaffContext,
  role: Role,
  doing: string,
): void {
  if (staff.role !== role) {
    throw new ForbiddenException({
      code: "forbidden",
      message: `Only a${role === "Administrator" ? "n" : ""} ${role} can ${doing}.`,
    });
  }
}

/**
 * Decision D3 (agreed): delivery addresses may only be changed by an
 * Administrator — not by Sales or Operations, who can otherwise manage
 * clients. A role check, not a permission switch, because it is not one.
 */
export function requireAddressAdministrator(staff: StaffContext): void {
  if (staff.role !== "Administrator") {
    throw new ForbiddenException({
      code: "forbidden",
      message: "Only an Administrator can change delivery addresses.",
    });
  }
}
