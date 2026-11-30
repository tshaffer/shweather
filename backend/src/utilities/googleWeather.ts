import dotenv from 'dotenv';
dotenv.config();

import axios from "axios";
import { ForecastDay, ForecastDaysResponse, ForecastHoursResponse } from "googleInterfaces";
import { ForecastHour } from "googleInterfaces";

const DAILY_FORECAST_BASE = "https://weather.googleapis.com/v1/forecast/days:lookup";
const HOURLY_FORECAST_BASE = "https://weather.googleapis.com/v1/forecast/hours:lookup";

/**
 * The server-only key for the Weather API. It is never sent to the browser,
 * so it can be restricted to the Weather API without a referrer restriction.
 * GOOGLE_MAPS_API_KEY (the browser key) is only a temporary fallback.
 */
let warnedAboutFallback = false;
function getWeatherApiKey(): string {
  const key = process.env.GOOGLE_WEATHER_API_KEY;
  if (key) return key;
  const fallback = process.env.GOOGLE_MAPS_API_KEY;
  if (fallback) {
    if (!warnedAboutFallback) {
      console.warn('[WARN] GOOGLE_WEATHER_API_KEY is not set; using the browser key GOOGLE_MAPS_API_KEY for Weather calls.');
      warnedAboutFallback = true;
    }
    return fallback;
  }
  throw new Error("Missing GOOGLE_WEATHER_API_KEY");
}

/**
 * GET a Weather API endpoint. The key travels in a header rather than the URL,
 * and axios errors (whose config holds the key) are replaced with a plain error
 * so the key can never reach a log line or an API response.
 */
async function weatherGet<T>(url: string, params: Record<string, string | number>): Promise<T> {
  try {
    const { data } = await axios.get<T>(url, {
      params,
      headers: { "X-Goog-Api-Key": getWeatherApiKey() },
      timeout: 15000,
    });
    return data;
  } catch (err) {
    const upstreamStatus = axios.isAxiosError(err) ? err.response?.status : undefined;
    const error = new Error(
      `Weather service request failed${upstreamStatus ? ` (status ${upstreamStatus})` : ''}`
    ) as Error & { statusCode: number };
    error.statusCode = 502;
    throw error;
  }
}

/**
 * Fetch up to `days` of daily forecasts (max 10).
 * Handles pagination via pageSize + nextPageToken.
 */
// Forecasts change slowly, so keep each location's result for a while.
// Coordinates are rounded to 3 decimals (~100 m) so the same place hits the cache.
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const cache = new Map<string, { expiresAt: number; value: Promise<unknown> }>();

/**
 * Return the cached result for `key`, or run `load` and cache its promise.
 * Caching the promise also lets concurrent requests share one Google fetch.
 * Failures are not cached.
 */
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.value as Promise<T>;

  const value = load();
  cache.delete(key);
  cache.set(key, { expiresAt: now + CACHE_TTL_MS, value });
  value.catch(() => cache.delete(key));

  // Map keeps insertion order, so the first keys are the oldest.
  while (cache.size > CACHE_MAX_ENTRIES) {
    cache.delete(cache.keys().next().value as string);
  }
  return value;
}

function locationKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

export interface DayForecasts {
  days: ForecastDay[];
  /** IANA time zone of the location, e.g. "America/Los_Angeles". */
  timeZoneId?: string;
}

/**
 * Fetch up to `days` (max 10) of daily forecasts, starting today at the location.
 */
export async function getDayForecasts(lat: number, lng: number, days = 10): Promise<DayForecasts> {
  const all = await cached(`days:${locationKey(lat, lng)}`, async () => {
    let out: ForecastDay[] = [];
    let pageToken: string | undefined;
    let timeZoneId: string | undefined;

    do {
      const params: Record<string, string | number> = {
        "location.latitude": lat,
        "location.longitude": lng,
        days: 10,
        pageSize: 10, // Google's maximum: one call for all 10 days
      };
      if (pageToken) params.pageToken = pageToken;

      const data = await weatherGet<ForecastDaysResponse>(DAILY_FORECAST_BASE, params);
      out = out.concat(data.forecastDays ?? []);
      timeZoneId ??= data.timeZone?.id;
      pageToken = data.nextPageToken;
    } while (pageToken && out.length < 10);

    return { days: out, timeZoneId };
  });

  // Google's forecast "day" runs 7 AM to 7 AM local time, so before 7 AM the
  // first entry is yesterday. Drop any day that is already over at the location.
  // Done on every read, so a cached result stays correct across midnight.
  const today = todayAt(all.timeZoneId);
  return {
    days: all.days.filter((d) => dateKey(d.displayDate) >= today).slice(0, days),
    timeZoneId: all.timeZoneId,
  };
}

// "YYYY-MM-DD" for a forecast displayDate, so dates compare as strings.
function dateKey(d: { year: number; month: number; day: number }): string {
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

// Today's date as "YYYY-MM-DD" in the given IANA time zone (server's zone if unknown).
function todayAt(timeZoneId?: string): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZoneId,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Fetch up to `hours` (max 72 here) of hourly forecasts, starting with the current hour.
 */
export async function getHourForecasts(lat: number, lng: number, hours = 72): Promise<ForecastHour[]> {
  const all = await cached(`hours:${locationKey(lat, lng)}`, async () => {
    let out: ForecastHour[] = [];
    let pageToken: string | undefined;

    do {
      const params: Record<string, string | number> = {
        "location.latitude": lat,
        "location.longitude": lng,
        hours: 72,
        pageSize: 24, // Google's maximum: three calls for 72 hours
      };
      if (pageToken) params.pageToken = pageToken;

      const data = await weatherGet<ForecastHoursResponse>(HOURLY_FORECAST_BASE, params);
      out = out.concat(data.forecastHours ?? []);
      pageToken = data.nextPageToken;
    } while (pageToken && out.length < 72);

    return out;
  });

  // A cached result can be up to CACHE_TTL_MS old; drop hours that have ended.
  const now = Date.now();
  return all
    .filter((h) => !h.interval?.endTime || Date.parse(h.interval.endTime) > now)
    .slice(0, hours);
}
