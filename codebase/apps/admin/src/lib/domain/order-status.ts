/**
 * The order status flow now lives in @app/contracts, because the API enforces
 * the same transitions the admin panel offers and the four status names are
 * product vocabulary used in both apps and in emails.
 *
 * This file stays as the admin's import point so screens need not know where
 * the flow came from.
 */
export {
  ORDER_STATUS_FLOW,
  STATUSES_AWAITING_ACTION,
  isFinalStatus,
  nextStep,
  statusAfter,
  statusLabel,
  statusStep,
  type NextStep,
  type StatusStep,
  type StatusTone,
} from "@app/contracts";
