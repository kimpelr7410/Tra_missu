export type Brand = "misu" | "milli" | "mates";
export type AccountStatus = "active" | "deleting" | "disabled";
export type GroupRole = "owner" | "admin" | "member";
export type SyncState = "local" | "pending" | "synced" | "conflict" | "rejected" | "unknown";
export type CalendarVisibility = "personal" | "group";

export interface CalendarEventV2 {
  id: string;
  kind: "calendar-event" | "meeting";
  visibility: CalendarVisibility;
  groupId?: string;
  title: string;
  startAt: string;
  endAt: string;
  timeZone: string;
  note?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
  deletedAt?: string | null;
}

export interface GroupMembership {
  groupId: string;
  brand: Brand;
  uid: string;
  role: GroupRole;
  status: "active" | "left" | "removed";
  revision: number;
}

export interface SessionContext {
  uid: string | null;
  generation: number;
  accountStatus: AccountStatus | "guest";
}

export function isCurrentSession(started: SessionContext, current: SessionContext): boolean {
  return started.uid === current.uid && started.generation === current.generation && started.accountStatus === current.accountStatus;
}

export function canAccessCalendarEvent(event: CalendarEventV2, context: {
  uid: string;
  activeGroupIds: ReadonlySet<string>;
}): boolean {
  if (event.visibility === "personal") return event.createdBy === context.uid && event.groupId === undefined;
  return typeof event.groupId === "string" && context.activeGroupIds.has(event.groupId);
}
