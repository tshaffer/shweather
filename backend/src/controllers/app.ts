import { Request, Response } from 'express';

import { version } from '../version';
import { getDayForecasts, getHourForecasts } from '../utilities';
import { ForecastHour } from 'googleInterfaces';

export const getVersion = (_request: Request, response: Response) => {
  response.json({ serverVersion: version });
};

/** An error that the central error handler turns into a 400 response. */
function badRequest(message: string): Error {
  return Object.assign(new Error(message), { statusCode: 400 });
}

/**
 * Read the `location` query parameter, a JSON object like {"lat":37.38,"lng":-122.14},
 * and check it's a real coordinate. Throws a 400 error if it isn't.
 */
function parseLocation(request: Request): { lat: number; lng: number } {
  const raw = request.query.location;
  if (typeof raw !== 'string' || raw === '') {
    throw badRequest('Missing "location" query parameter, e.g. location={"lat":37.38,"lng":-122.14}');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw badRequest('"location" must be JSON, e.g. {"lat":37.38,"lng":-122.14}');
  }

  const { lat, lng } = (parsed ?? {}) as { lat?: unknown; lng?: unknown };
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw badRequest('"location.lat" must be a number from -90 to 90');
  }
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw badRequest('"location.lng" must be a number from -180 to 180');
  }
  return { lat, lng };
}

export const getDailyForecast = async (request: Request, response: Response) => {
  const { lat, lng } = parseLocation(request);
  const { days, timeZoneId } = await getDayForecasts(lat, lng, 10);

  // timeZone lets clients show sunrise/sunset in the location's local time.
  return response.json({
    days,
    timeZone: timeZoneId,
  });
};

export const getHourlyForecast = async (request: Request, response: Response) => {
  const { lat, lng } = parseLocation(request);
  const hours: ForecastHour[] = await getHourForecasts(lat, lng, 72);

  return response.json({
    hours,
  });
};
