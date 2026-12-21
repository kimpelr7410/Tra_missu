import { describe, expect, it } from "vitest";
import { convertLegacyDocument } from "../../tools/v1-events-dry-run.mjs";

const source = (data) => ({ path: "couples/group-a/calendarEvents/event-a", data: { createdBy: "uid-a", eventName: "Trip", startDate: "2026-12-21", endDate: "2026-12-21", ...data } });

describe("V1 calendar event dry-run conversion", () => {
  it("previews an all-day event with an exclusive next-day boundary", () => {
    const result = convertLegacyDocument(source({}), "Asia/Seoul", "2026-12-22T00:00:00Z");
    expect(result.status).toBe("converted-preview");
    expect(result.data).toMatchObject({ kind: "shared", allDay: true, startDate: "2026-12-21", endDateExclusive: "2026-12-22", timezone: "Asia/Seoul", revision: 1 });
    expect(result.data.startAt).toBe("2026-12-20T15:00:00.000Z");
    expect(result.data.endAt).toBe("2026-12-21T15:00:00.000Z");
  });

  it("converts a unique local time and preserves the note only in the preview file", () => {
    const result = convertLegacyDocument(source({ startTime: "09:15", endTime: "10:45", note: "Bring documents" }), "Asia/Seoul", "2026-12-22T00:00:00Z");
    expect(result.status).toBe("converted-preview");
    expect(result.data.startAt).toBe("2026-12-21T00:15:00.000Z");
    expect(result.data.endAt).toBe("2026-12-21T01:45:00.000Z");
    expect(result.data.note).toBe("Bring documents");
  });

  it("requires review for missing ownership and DST gap or fold times", () => {
    expect(convertLegacyDocument(source({ createdBy: undefined }), "Asia/Seoul", "2026-12-22T00:00:00Z").issue).toBe("missing-createdBy");
    const gap = source({ startDate: "2026-03-08", endDate: "2026-03-08", startTime: "02:30", endTime: "03:30" });
    const fold = source({ startDate: "2026-11-01", endDate: "2026-11-01", startTime: "01:30", endTime: "02:30" });
    expect(convertLegacyDocument(gap, "America/New_York", "2026-12-22T00:00:00Z").issue).toBe("nonexistent-local-time");
    expect(convertLegacyDocument(fold, "America/New_York", "2026-12-22T00:00:00Z").issue).toBe("ambiguous-local-time");
  });
});
