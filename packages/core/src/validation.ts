import type { CalendarEventV2 } from "./model";

export type ValidationIssue = { field: string; code: string };

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validateCalendarEvent(value: CalendarEventV2): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!value.id || value.id.length > 128) issues.push({ field: "id", code: "invalid" });
  if (!value.createdBy || value.createdBy.length > 128) issues.push({ field: "createdBy", code: "invalid" });
  if (!value.title.trim() || value.title.length > 80) issues.push({ field: "title", code: "length" });
  if (!(value.startAt instanceof Date) || Number.isNaN(value.startAt.getTime())) issues.push({ field: "startAt", code: "instant" });
  if (!(value.endAt instanceof Date) || Number.isNaN(value.endAt.getTime())) issues.push({ field: "endAt", code: "instant" });
  if (value.startAt instanceof Date && value.endAt instanceof Date && value.startAt >= value.endAt) issues.push({ field: "endAt", code: "order" });
  if (!value.timezone || value.timezone.length > 64) issues.push({ field: "timezone", code: "invalid" });
  if (!Number.isSafeInteger(value.revision) || value.revision < 1) issues.push({ field: "revision", code: "positive-integer" });
  if (value.allDay && (!value.startDate || !LOCAL_DATE.test(value.startDate))) issues.push({ field: "startDate", code: "local-date" });
  if (value.allDay && (!value.endDateExclusive || !LOCAL_DATE.test(value.endDateExclusive))) issues.push({ field: "endDateExclusive", code: "local-date" });
  if (value.allDay && value.startDate && value.endDateExclusive && value.startDate >= value.endDateExclusive) issues.push({ field: "endDateExclusive", code: "order" });
  if (!value.allDay && (value.startDate !== undefined || value.endDateExclusive !== undefined)) issues.push({ field: "startDate", code: "unexpected-local-date" });
  if ((value.note?.length ?? 0) > 500) issues.push({ field: "note", code: "length" });
  if ((value.location?.length ?? 0) > 180) issues.push({ field: "location", code: "length" });
  return issues;
}
