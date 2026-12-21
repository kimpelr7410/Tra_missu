import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^(\d{2}):(\d{2})$/;

function parseDate(value) {
  const match = DATE.exec(value ?? "");
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? { y, m, d } : null;
}

function localInstant(date, time, timezone) {
  const timeMatch = TIME.exec(time ?? "");
  if (!timeMatch || !parseDate(date)) return { error: "invalid-local-date-or-time" };
  const [, hour, minute] = timeMatch.map(Number);
  if (hour > 23 || minute > 59) return { error: "invalid-local-date-or-time" };
  const { y, m, d } = parseDate(date);
  const wall = Date.UTC(y, m - 1, d, hour, minute);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const offsets = new Set();
  for (let delta = -36; delta <= 36; delta += 6) {
    const sample = wall + delta * 60 * 60 * 1000;
    const parts = Object.fromEntries(formatter.formatToParts(sample).map(({ type, value }) => [type, value]));
    const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    offsets.add(asUtc - sample);
  }
  const candidates = [...offsets].map((offset) => wall - offset).filter((instant) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]));
    return +parts.year === y && +parts.month === m && +parts.day === d && +parts.hour === hour && +parts.minute === minute;
  });
  if (candidates.length === 0) return { error: "nonexistent-local-time" };
  if (candidates.length > 1) return { error: "ambiguous-local-time" };
  return { value: new Date(candidates[0]).toISOString() };
}

function nextDate(value) {
  const { y, m, d } = parseDate(value);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

export function convertLegacyDocument(document, timezone, migrationTime) {
  const path = document?.path;
  const data = document?.data;
  if (typeof path !== "string" || !/^couples\/[^/]+\/calendarEvents\/[^/]+$/.test(path)) return { sourcePath: path ?? null, status: "review", issue: "unsupported-path" };
  if (!data || typeof data !== "object" || Array.isArray(data)) return { sourcePath: path, status: "review", issue: "invalid-document" };
  if (typeof data.createdBy !== "string" || !data.createdBy) return { sourcePath: path, status: "review", issue: "missing-createdBy" };
  if (typeof data.eventName !== "string" || !data.eventName.trim() || data.eventName.length > 80) return { sourcePath: path, status: "review", issue: "invalid-eventName" };
  if (typeof timezone !== "string" || !timezone) return { sourcePath: path, status: "review", issue: "timezone-required" };
  try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { return { sourcePath: path, status: "review", issue: "invalid-timezone" }; }
  if (Number.isNaN(Date.parse(migrationTime))) return { sourcePath: path, status: "review", issue: "invalid-migration-time" };
  const id = path.split("/").at(-1);
  const target = { kind: "shared", title: data.eventName.trim(), createdBy: data.createdBy, timezone, status: "confirmed", revision: 1, createdAt: new Date(migrationTime).toISOString(), updatedAt: new Date(migrationTime).toISOString() };
  if (data.note !== undefined) {
    if (typeof data.note !== "string" || data.note.length > 500) return { sourcePath: path, status: "review", issue: "invalid-note" };
    if (data.note) target.note = data.note;
  }
  if (data.startTime === undefined && data.endTime === undefined) {
    if (!parseDate(data.startDate) || !parseDate(data.endDate) || data.startDate > data.endDate) return { sourcePath: path, status: "review", issue: "invalid-all-day-range" };
    const start = localInstant(data.startDate, "00:00", timezone);
    const endDateExclusive = nextDate(data.endDate);
    const end = localInstant(endDateExclusive, "00:00", timezone);
    if (start.error || end.error) return { sourcePath: path, status: "review", issue: start.error ?? end.error };
    Object.assign(target, { allDay: true, startDate: data.startDate, endDateExclusive, startAt: start.value, endAt: end.value });
  } else {
    if (!parseDate(data.startDate) || !parseDate(data.endDate)) return { sourcePath: path, status: "review", issue: "invalid-timed-range" };
    const start = localInstant(data.startDate, data.startTime, timezone);
    const end = localInstant(data.endDate, data.endTime, timezone);
    if (start.error || end.error) return { sourcePath: path, status: "review", issue: start.error ?? end.error };
    if (Date.parse(start.value) >= Date.parse(end.value)) return { sourcePath: path, status: "review", issue: "invalid-time-order" };
    Object.assign(target, { allDay: false, startAt: start.value, endAt: end.value });
  }
  if (typeof data.location === "string" && data.location.length <= 180 && data.location) target.location = data.location;
  else if (data.location !== undefined && (typeof data.location !== "string" || data.location.length > 180)) return { sourcePath: path, status: "review", issue: "invalid-location" };
  return { sourcePath: path, targetPath: path, status: "converted-preview", migrationTimeUsed: true, data: target };
}

export async function runDryRun({ input, output, timezone, migrationTime }) {
  const parsed = JSON.parse(await readFile(input, "utf8"));
  if (!Array.isArray(parsed.documents)) throw new Error("Input must contain a documents array.");
  const results = parsed.documents.map((document) => convertLegacyDocument(document, timezone, migrationTime));
  const report = { mode: "dry-run", writesPerformed: 0, timezone, migrationTime, convertedPreviewCount: results.filter((item) => item.status === "converted-preview").length, reviewCount: results.filter((item) => item.status === "review").length, results };
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, { flag: "wx", mode: 0o600 });
  return report;
}

async function main() {
  const args = process.argv.slice(2);
  const options = Object.fromEntries(args.reduce((all, arg, index) => arg.startsWith("--") ? [...all, [arg.slice(2), args[index + 1]]] : all, []));
  for (const key of ["input", "output", "timezone", "migration-time"]) if (!options[key]) throw new Error(`Missing --${key}.`);
  const report = await runDryRun({ input: options.input, output: options.output, timezone: options.timezone, migrationTime: options["migration-time"] });
  process.stdout.write(`${JSON.stringify({ mode: report.mode, writesPerformed: 0, convertedPreviewCount: report.convertedPreviewCount, reviewCount: report.reviewCount, output: options.output })}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
