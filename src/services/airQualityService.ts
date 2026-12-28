import axios from 'axios';
import type { Coordinates } from '../types/weather';
import type { AirQualityData, AirQualityResponse } from '../types/airQuality';
import { getAqiLevel } from '../types/airQuality';
import { createCache } from '../utils/cache';

const airQualityApi = axios.create({
  baseURL: 'https://air-quality-api.open-meteo.com/v1',
  timeout: 12000,
});

const AQI_TTL_MS = 30 * 60 * 1000;
const cache = createCache('air-quality-cache');

const normalizeAirQuality = (data: AirQualityResponse): AirQualityData => ({
  usAqi: data.current.us_aqi,
  pm25: data.current.pm2_5,
  pm10: data.current.pm10,
  ozone: data.current.ozone,
  level: getAqiLevel(data.current.us_aqi),
});

export const getAirQuality = async (
  { lat, lon }: Coordinates,
  options?: { signal?: AbortSignal; bypassCache?: boolean },
): Promise<AirQualityData> => {
  const cacheKey = `aqi:${lat.toFixed(3)}:${lon.toFixed(3)}`;
  if (!options?.bypassCache) {
    const cached = cache.read<AirQualityData>(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const response = await airQualityApi.get<AirQualityResponse>('/air-quality', {
    params: {
      latitude: lat,
      longitude: lon,
      current: ['us_aqi', 'pm2_5', 'pm10', 'ozone'].join(','),
    },
    signal: options?.signal,
  });

  const normalized = normalizeAirQuality(response.data);
  cache.write(cacheKey, normalized, AQI_TTL_MS);
  return normalized;
};
