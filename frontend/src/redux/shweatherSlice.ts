import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';
import { DailyForecastDay, ForecastDaysResponse, ForecastHour, ForecastHoursResponse, ShWeatherLocation } from '../types';

interface ShWeatherState {
  forecastView?: 'daily' | 'hourly';
  dailyForecasts: DailyForecastDay[];
  /** IANA time zone of the daily forecast's location, for sunrise/sunset. */
  dailyTimeZone?: string;
  hourlyForecasts: ForecastHour[];
  lastLocation: ShWeatherLocation | null;
  recentLocations: ShWeatherLocation[];
  isLoadingDaily: boolean;
  isLoadingHourly: boolean;
  // requestId of the newest fetch of each kind. Responses from older fetches
  // are ignored, so a slow earlier request can't overwrite a newer forecast.
  latestDailyRequestId?: string;
  latestHourlyRequestId?: string;
}

const initialState: ShWeatherState = {
  forecastView: 'daily',
  dailyForecasts: [],
  hourlyForecasts: [],
  lastLocation: null,
  recentLocations: [],
  isLoadingDaily: false,
  isLoadingHourly: false,
};

export const fetchDailyForecast = createAsyncThunk(
  'forecast/fetchDailyForecast',
  async ({ location: locationCoordinates }: { location: google.maps.LatLngLiteral }) => {
    const response = await axios.get('/api/v1/dailyForecast', {
      params: { location: JSON.stringify(locationCoordinates) },
    });
    return { days: response.data.days, timeZone: response.data.timeZone as string | undefined };
  }
);

export const fetchHourlyForecast = createAsyncThunk(
  'forecast/fetchHourlyForecast',
  async ({ location: locationCoordinates }: { location: google.maps.LatLngLiteral }) => {
    const response = await axios.get('/api/v1/hourlyForecast', {
      params: { location: JSON.stringify(locationCoordinates) },
    });
    return { hours: response.data.hours };
  }
);

const shweatherSlice = createSlice({
  name: 'shweather',
  initialState,
  reducers: {
    setForecastView: (state, action: PayloadAction<'daily' | 'hourly'>) => {
      state.forecastView = action.payload;
    },
    setRecentLocations: (state, action: PayloadAction<ShWeatherLocation[]>) => {
      state.recentLocations = action.payload;
    },
    setLastLocation: (state, action: PayloadAction<ShWeatherLocation | null>) => {
      state.lastLocation = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDailyForecast.pending, (state, action) => {
        state.isLoadingDaily = true;
        state.latestDailyRequestId = action.meta.requestId;
      })
      .addCase(fetchDailyForecast.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.latestDailyRequestId) return; // stale
        state.isLoadingDaily = false;
        const { days, timeZone } = action.payload as ForecastDaysResponse;
        state.dailyForecasts = days;
        state.dailyTimeZone = timeZone;
      })
      .addCase(fetchDailyForecast.rejected, (state, action) => {
        if (action.meta.requestId !== state.latestDailyRequestId) return; // stale
        state.isLoadingDaily = false;
      })
      .addCase(fetchHourlyForecast.pending, (state, action) => {
        state.isLoadingHourly = true;
        state.latestHourlyRequestId = action.meta.requestId;
      })
      .addCase(fetchHourlyForecast.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.latestHourlyRequestId) return; // stale
        state.isLoadingHourly = false;
        const { hours } = action.payload as ForecastHoursResponse;
        state.hourlyForecasts = hours;
      })
      .addCase(fetchHourlyForecast.rejected, (state, action) => {
        if (action.meta.requestId !== state.latestHourlyRequestId) return; // stale
        state.isLoadingHourly = false;
      });
  },
});

export const {
  setForecastView,
  setRecentLocations,
  setLastLocation,
} = shweatherSlice.actions;

export default shweatherSlice.reducer;

