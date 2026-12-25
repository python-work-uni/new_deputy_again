import { DEFAULT_TIMEZONE, formatTime12h, utcToLocal } from "./rostering";

export function formatHoursValue(minutes: number): string {
  const hours = Math.round((Math.abs(minutes) / 60) * 100) / 100;
  return String(hours);
}

export function formatSignedVariance(minutes: number): string {
  if (minutes > 0) return `+${formatHoursValue(minutes)} h`;
  if (minutes < 0) return `-${formatHoursValue(minutes)} h`;
  return "0 h";
}

export function formatEntryDate(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

export function formatLocalTime12(iso: string, timezone: string = DEFAULT_TIMEZONE): string {
  return formatTime12h(utcToLocal(iso, timezone).time);
}

export function formatLocalDateTime(iso: string, timezone: string = DEFAULT_TIMEZONE): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
