import { useEffect, useState } from 'react';
import { getWeatherByCoords } from '../services/weatherService';
import type { FavoriteEntry, WeatherBundle } from '../types/weather';

export const useFavoritesWeather = (favorites: FavoriteEntry[]) => {
  const [previews, setPreviews] = useState<Record<string, WeatherBundle>>({});

  useEffect(() => {
    if (favorites.length === 0) {
      setPreviews({});
      return;
    }

    const controller = new AbortController();

    const loadAll = async () => {
      const results = await Promise.allSettled(
        favorites.map(async (fav) => {
          const data = await getWeatherByCoords(fav.coordinates, {
            signal: controller.signal,
            location: { name: fav.name, country: fav.country },
          });
          return [fav.id, data] as const;
        }),
      );

      if (controller.signal.aborted) {
        return;
      }

      const next: Record<string, WeatherBundle> = {};
      for (const result of results) {
        if (result.status === 'fulfilled') {
          const [id, bundle] = result.value;
          next[id] = bundle;
        }
      }
      setPreviews(next);
    };

    void loadAll();

    return () => {
      controller.abort();
    };
  }, [favorites]);

  return previews;
};
