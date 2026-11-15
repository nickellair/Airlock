import { AssistantModel, ModelUnavailableError, type ModelStep } from "./assistant-model.js";

/**
 * The model when there is none.
 *
 * Chosen in production when no model is configured. The API still boots and
 * every other route works; the assistant says it cannot be reached and points
 * to the Contact screen. That is the honest answer, and it is why a missing
 * model is not a reason to refuse to start.
 */
export class UnavailableModel extends AssistantModel {
  readonly name = "unavailable";

  respond(): Promise<ModelStep> {
    return Promise.reject(new ModelUnavailableError("No model is configured."));
  }
}
