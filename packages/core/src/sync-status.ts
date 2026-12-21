import type { SyncState } from "./model";

export type SyncFailure = "offline" | "permission-denied" | "quota-exceeded" | "revision-conflict" | "response-unknown";

export function stateForFailure(failure: SyncFailure): SyncState {
  switch (failure) {
    case "offline": return "pending";
    case "revision-conflict": return "conflict";
    case "permission-denied":
    case "quota-exceeded": return "rejected";
    case "response-unknown": return "unknown";
  }
}
