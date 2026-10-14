/**
 * The view models moved into @app/contracts, because the API returns these
 * shapes and the admin renders them, so both sides need the type.
 *
 * This file stays as the admin's import point so no screen had to change.
 */
export {
  PAGE_SIZE,
  type ApprovedProductRow,
  type ClientAccessRow,
  type ClientSummary,
  type OrderListItem,
  type Page,
  type ProductRow,
  type StaffRow,
} from "@app/contracts";
