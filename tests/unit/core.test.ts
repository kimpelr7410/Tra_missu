import { describe, expect, it } from "vitest";
import { canAccessCalendarEvent, isCurrentSession, type CalendarEventV2, type SessionContext } from "../../packages/core/src/model";
import { validateCalendarEvent } from "../../packages/core/src/validation";
import { stateForFailure } from "../../packages/core/src/sync-status";
import { userScopedStorageKey } from "../../packages/core/src/storage-scope";

const event: CalendarEventV2 = {
  id: "event-1", kind: "calendar-event", visibility: "personal", title: "Study",
  startAt: "2026-12-21T09:00:00Z", endAt: "2026-12-21T10:00:00Z", timeZone: "Asia/Seoul",
  createdBy: "uid-a", createdAt: "2026-12-20T09:00:00Z", updatedAt: "2026-12-20T09:00:00Z", revision: 1,
};

describe("shared domain policies", () => {
  it("validates an event and rejects implicit group visibility", () => {
    expect(validateCalendarEvent(event)).toEqual([]);
    expect(validateCalendarEvent({ ...event, visibility: "group" })).toContainEqual({ field: "groupId", code: "group-event-needs-group" });
  });

  it("limits personal events to the owner and group events to active memberships", () => {
    expect(canAccessCalendarEvent(event, { uid: "uid-a", activeGroupIds: new Set() })).toBe(true);
    expect(canAccessCalendarEvent(event, { uid: "uid-b", activeGroupIds: new Set() })).toBe(false);
    expect(canAccessCalendarEvent({ ...event, visibility: "group", groupId: "g1" }, { uid: "uid-a", activeGroupIds: new Set(["g1"]) })).toBe(true);
  });

  it("invalidates work from an earlier account or generation", () => {
    const first: SessionContext = { uid: "uid-a", generation: 2, accountStatus: "active" };
    expect(isCurrentSession(first, first)).toBe(true);
    expect(isCurrentSession(first, { ...first, uid: "uid-b" })).toBe(false);
    expect(isCurrentSession(first, { ...first, generation: 3 })).toBe(false);
  });

  it("separates local keys by UID and preserves guest legacy keys", () => {
    expect(userScopedStorageKey("dmddo.misu.meetings", "uid-a")).not.toBe(userScopedStorageKey("dmddo.misu.meetings", "uid-b"));
    expect(userScopedStorageKey("dmddo.misu.meetings", null)).toBe("dmddo.misu.meetings");
  });

  it("maps failures to visible synchronization states", () => {
    expect(stateForFailure("offline")).toBe("pending");
    expect(stateForFailure("revision-conflict")).toBe("conflict");
    expect(stateForFailure("response-unknown")).toBe("unknown");
  });
});
