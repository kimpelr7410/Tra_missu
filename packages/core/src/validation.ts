import type { CalendarEventV2 } from "./model";

export type ValidationIssue = { field: string; code: string };

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export function validateCalendarEvent(value: CalendarEventV2): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!value.id || value.id.length > 128) issues.push({ field: "id", code: "invalid" });
  if (!value.createdBy || value.createdBy.length > 128) issues.push({ field: "createdBy", code: "invalid" });
  if (!value.title.trim() || value.title.length > 80) issues.push({ field: "title", code: "length" });
  if (!ISO_INSTANT.test(value.startAt) || Number.isNaN(Date.parse(value.startAt))) issues.push({ field: "startAt", code: "instant" });
  if (!ISO_INSTANT.test(value.endAt) || Number.isNaN(Date.parse(value.endAt))) issues.push({ field: "endAt", code: "instant" });
  if (Date.parse(value.startAt) >= Date.parse(value.endAt)) issues.push({ field: "endAt", code: "order" });
  if (!value.timeZone || value.timeZone.length > 64) issues.push({ field: "timeZone", code: "invalid" });
  if (!Number.isSafeInteger(value.revision) || value.revision < 1) issues.push({ field: "revision", code: "positive-integer" });
  if (value.visibility === "personal" && value.groupId !== undefined) issues.push({ field: "groupId", code: "personal-event-has-group" });
  if (value.visibility === "group" && !value.groupId) issues.push({ field: "groupId", code: "group-event-needs-group" });
  if ((value.note?.length ?? 0) > 500) issues.push({ field: "note", code: "length" });
  return issues;
}
