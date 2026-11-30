import dayjs from "dayjs";
import { TimeOfDay } from "../types";

export function timeOfDayToDate(timeOfDay: TimeOfDay): Date {
  return new Date(
    timeOfDay.year,
    timeOfDay.month - 1, // JS months are 0-based
    timeOfDay.day,
    timeOfDay.hours,
    timeOfDay.minutes,
    timeOfDay.seconds,
    Math.floor((timeOfDay.nanos ?? 0) / 1_000_000) // nanos → ms
  );
}

export const toFahrenheit = (c?: number) =>
  typeof c === "number" ? (c * 9) / 5 + 32 : undefined;

export const fmtTempF = (c?: number) =>
  typeof c === "number" ? `${toFahrenheit(c)!.toFixed(0)}°F` : "—";

export const fmtPct = (n?: number) => (typeof n === "number" ? `${n}%` : "—");

export const toMph = (kph?: number) =>
  typeof kph === "number" ? Math.round(kph * 0.621371) : undefined;

/**
 * Format an ISO timestamp as e.g. "7:05 am" in the given IANA time zone
 * (the forecast location's), falling back to the browser's zone.
 */
export function formatTimeOfDayFromISO(isoString: string, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone })
      .format(new Date(isoString))
      .toLowerCase();
  } catch {
    // Unknown time zone id: fall back to the browser's zone.
    return dayjs(isoString).format("h:mm a");
  }
}

