import dotenv from 'dotenv';
dotenv.config();
console.log('Environment variables loaded from .env file in googleWeather.ts');
console.log('GOOGLE_MAPS_API_KEY:', process.env.GOOGLE_MAPS_API_KEY ? '***' : 'MISSING');

import axios from "axios";
import { ForecastDay, ForecastDaysResponse, ForecastHoursResponse } from "googleInterfaces";
import { ForecastHour } from "googleInterfaces";

const DAILY_FORECAST_BASE = "https://weather.googleapis.com/v1/forecast/days:lookup";
const HOURLY_FORECAST_BASE = "https://weather.googleapis.com/v1/forecast/hours:lookup";

/**
 * Fetch up to `days` of daily forecasts (max 10).
 * Handles pagination via pageSize + nextPageToken.
 */
export async function getDayForecasts(
  lat: number,
  lng: number,
  days = 10,
  pageSize = 5
): Promise<ForecastDay[]> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) throw new Error("Missing GOOGLE_MAPS_API_KEY");

  let out: ForecastDay[] = [];
  let pageToken: string | undefined;
  let timeZoneId: string | undefined;

  do {
    const params: Record<string, string | number> = {
      key: apiKey,
      "location.latitude": lat,
      "location.longitude": lng,
      days,
      pageSize,
    };
    if (pageToken) params.pageToken = pageToken;

    const { data } = await axios.get<ForecastDaysResponse>(DAILY_FORECAST_BASE, { params });
    out = out.concat(data.forecastDays ?? []);
    timeZoneId ??= data.timeZone?.id;
    pageToken = data.nextPageToken;
  } while (pageToken && out.length < days);

  // Google's forecast "day" runs 7 AM to 7 AM local time, so before 7 AM the
  // first entry is yesterday. Drop any day that is already over at the location.
  const today = todayAt(timeZoneId);
  return out.filter((d) => dateKey(d.displayDate) >= today).slice(0, days);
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

export async function getHourForecasts(
  lat: number,
  lng: number,
  hours = 72,
  pageSize = 5
): Promise<ForecastHour[]> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) throw new Error("Missing GOOGLE_MAPS_API_KEY");

  let out: ForecastHour[] = [];
  let pageToken: string | undefined;

  do {
    const params: Record<string, string | number> = {
      key: apiKey,
      "location.latitude": lat,
      "location.longitude": lng,
      hours,
      pageSize,
    };
    if (pageToken) params.pageToken = pageToken;

    const { data } = await axios.get<ForecastHoursResponse>(HOURLY_FORECAST_BASE, { params });
    out = out.concat(data.forecastHours ?? []);
    pageToken = data.nextPageToken;
  } while (pageToken && out.length < hours);

  return out.slice(0, hours);
}
