export type Brand = "misu" | "milli" | "mates";
export type AccountStatus = "active" | "deleting" | "disabled";
export type GroupRole = "owner" | "admin" | "member";
export type SyncState = "local" | "pending" | "synced" | "conflict" | "rejected" | "unknown";
export type EventKind = "personal" | "shared" | "meeting";
export type EventStatus = "confirmed" | "cancelled";

export interface UserGroupSlots {
  misuGroupId: string | null;
  milliGroupId: string | null;
  matesGroupCount: number;
  membershipRevision: number;
}

export interface CalendarEventV2 {
  id: string;
  kind: EventKind;
  title: string;
  startAt: Date;
  endAt: Date;
  timezone: string;
  allDay: boolean;
  startDate?: string;
  endDateExclusive?: string;
  status: EventStatus;
  note?: string;
  location?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  revision: number;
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
  groupId?: string;
  activeGroupIds: ReadonlySet<string>;
}): boolean {
  if (event.kind === "personal") return event.createdBy === context.uid;
  return context.groupId !== undefined && context.activeGroupIds.has(context.groupId);
}
