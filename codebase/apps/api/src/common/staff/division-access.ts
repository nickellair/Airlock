import { ForbiddenException } from "@nestjs/common";
import {
  ALWAYS_EVERY_DIVISION,
  canAccessDivision,
  type DivisionAccess,
  type Role,
} from "@app/contracts";
import type { StaffContext } from "./staff-context.js";

/**
 * Division access: which parts of the catalogue a staff member works with.
 *
 * Acme asked on 7 Dec 2026 for it to be set per person and to cover the
 * catalogue only. A staff member denied a division cannot list, open, edit,
 * import, export or approve its products. Clients and orders are untouched:
 * neither belongs to one division, and an order can mix several.
 *
 * Everything that enforces it goes through this file, so a read that filters
 * and a write that refuses cannot disagree about the rule.
 */

/** What a staff row's two columns mean, with the Administrator rule applied. */
export function divisionAccessOf(row: {
  role: string;
  allDivisions: boolean;
  divisions: readonly string[];
}): DivisionAccess {
  if (ALWAYS_EVERY_DIVISION.has(row.role as Role) || row.allDivisions) return null;
  return [...row.divisions];
}

/**
 * A Prisma `where` fragment for products this person may see. Empty for
 * every division, so an unrestricted account runs exactly the query it ran
 * before this existed.
 */
export type DivisionScope = { division?: { in: string[] } };

export function divisionWhere(staff: StaffContext): DivisionScope {
  return staff.divisions === null ? {} : { division: { in: [...staff.divisions] } };
}

/** Whether this person may work with products filed under `division`. */
export function mayUseDivision(staff: StaffContext, division: string): boolean {
  return canAccessDivision(staff.divisions, division);
}

/** Throws 403 unless this person may work with products in `division`. */
export function requireDivision(staff: StaffContext, division: string): void {
  if (mayUseDivision(staff, division)) return;

  throw new ForbiddenException({
    code: "forbidden",
    message: `This account does not have access to the ${division} division.`,
  });
}

/**
 * Throws 403 if any of these divisions is closed to this person, naming the
 * first. For writes that touch several products at once, such as adding
 * products to a client's range.
 */
export function requireDivisions(staff: StaffContext, divisions: Iterable<string>): void {
  for (const division of divisions) requireDivision(staff, division);
}
