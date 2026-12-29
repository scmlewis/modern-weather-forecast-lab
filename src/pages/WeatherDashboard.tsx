import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, CloudRain, Compass, Eye, Gauge, RefreshCw, Settings2, Sun, WifiOff, Wind } from 'lucide-react';
import { AnimatedWeatherBackground } from '../components/AnimatedWeatherBackground';
import { AirQualityCard } from '../components/AirQualityCard';
import { AlertBanner } from '../components/AlertBanner';
import { CompareCitiesModal } from '../components/CompareCitiesModal';
import { CurrentWeatherCard } from '../components/CurrentWeatherCard';
import { ErrorBanner } from '../components/ErrorBanner';
import { FavoritesBar } from '../components/FavoritesBar';
import { InfoButton } from '../components/InfoButton';
import { LoadingState } from '../components/LoadingState';
import { MetricCard } from '../components/MetricCard';
import { RecentSearches } from '../components/RecentSearches';
import { SearchBar } from '../components/SearchBar';
import { ThemeToggle } from '../components/ThemeToggle';
import { useDarkMode } from '../hooks/useDarkMode';
import { useFavoritesWeather } from '../hooks/useFavoritesWeather';
import { useGeolocation } from '../hooks/useGeolocation';
import { useLocationAutocomplete } from '../hooks/useLocationAutocomplete';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { getAirQuality } from '../services/airQualityService';
import {
  getWeatherByCoords,
  getWeatherByLocation,
  searchLocations,
  type LocationLabelOverride,
} from '../services/weatherService';
import type { AirQualityData } from '../types/airQuality';
import type { FavoriteEntry, LocationSuggestion, RecentSearchEntry, WeatherBundle } from '../types/weather';
import { getWeatherGradient } from '../utils/weatherTheme';
import { checkAlerts } from '../utils/alerts';
import { getErrorMessage } from '../utils/errors';
import {
  formatSpeed,
  formatWindDirection,
  formatUvIndex,
  getUvLevel,
  type TemperatureUnit,
  type TimeMode,
  type WindSpeedUnit,
} from '../utils/format';

const DEFAULT_CITY = 'London';
const MAX_RECENT_SEARCHES = 6;

const AUTO_REFRESH_OPTIONS = [
  { value: null as number | null, label: 'Off' },
  { value: 1800000, label: '30m' },
  { value: 3600000, label: '60m' },
];

const formatTimeSince = (date: Date): string => {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ago`;
};

const UpdatedLabel = ({ lastUpdated }: { lastUpdated: Date | null }) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!lastUpdated) {
      return;
    }

    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setTick((n) => n + 1);
      }
    }, 60_000);

    return () => window.clearInterval(id);
  }, [lastUpdated]);

  return (
    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
      {lastUpdated ? `Updated ${formatTimeSince(lastUpdated)}` : 'Now'}
    </span>
  );
};

const ForecastDetails = lazy(() =>
  import('../components/ForecastDetails').then((module) => ({
    default: module.ForecastDetails,
  })),
);

const HourlyChart = lazy(() =>
  import('../components/HourlyChart').then((module) => ({
    default: module.HourlyChart,
  })),
);

const RainRadarMap = lazy(() =>
  import('../components/RainRadarMap').then((module) => ({
    default: module.RainRadarMap,
  })),
);

const getWeatherHeadline = (condition?: string) => {
  const normalized = condition?.toLowerCase() ?? '';

  if (normalized.includes('thunder')) {
    return 'Storm energy in the air.';
  }

  if (normalized.includes('rain') || normalized.includes('drizzle')) {
    return 'Rain on the way, stay cozy.';
  }

  if (normalized.includes('snow')) {
    return 'Snowfall ahead, layer up.';
  }

  if (normalized.includes('fog')) {
    return 'Low visibility, take it slow.';
  }

  if (normalized.includes('cloud')) {
    return 'Soft light, steady skies.';
  }

  return 'Bright skies, clear plans.';
};

const formatRecentLabel = (name: string, country?: string) => {
  if (!country || country.toLowerCase() === 'local') {
    return name;
  }

  return `${name}, ${country}`;
};

const createCityEntry = (city: string): RecentSearchEntry => {
  const normalized = city.trim();
  const baseName = normalized.split(',')[0]?.trim().toLowerCase();

  return {
    id: `city:${normalized.toLowerCase()}`,
    label: normalized,
    kind: 'city',
    dedupeKey: baseName || normalized.toLowerCase(),
    query: normalized,
  };
};

const createLocationEntry = (suggestion: LocationSuggestion): RecentSearchEntry => ({
  id: `location:${suggestion.id}`,
  label: suggestion.label,
  kind: 'location',
  dedupeKey: suggestion.name.trim().toLowerCase(),
  location: suggestion,
});

const createCoordsEntry = (coords: { lat: number; lon: number }, label: string): RecentSearchEntry => {
  const key = `coords:${coords.lat.toFixed(3)}:${coords.lon.toFixed(3)}`;

  return {
    id: key,
    label,
    kind: 'coords',
    dedupeKey: key,
    coords,
  };
};

const normalizeRecentSearches = (
  entries: Array<RecentSearchEntry | string>,
): { normalized: RecentSearchEntry[]; hadLegacy: boolean } => {
  let hadLegacy = false;

  const normalized = entries
    .map((entry) => {
      if (typeof entry === 'string') {
        hadLegacy = true;
        return createCityEntry(entry);
      }

      if (!entry || typeof entry !== 'object') {
        hadLegacy = true;
        return null;
      }

      if (!entry.id) {
        hadLegacy = true;
        return {
          ...entry,
          id: `${entry.kind}:${entry.label.toLowerCase()}`,
        };
      }

      if (!entry.dedupeKey) {
        const baseName = entry.label.split(',')[0]?.trim().toLowerCase();
        return {
          ...entry,
          dedupeKey: entry.kind === 'coords'
            ? entry.id
            : baseName || entry.label.toLowerCase(),
        };
      }

      return entry;
    })
    .filter((entry): entry is RecentSearchEntry => Boolean(entry));

  const deduped: RecentSearchEntry[] = [];
  const seen = new Set<string>();

  normalized.forEach((entry) => {
    const key = entry.dedupeKey || entry.id || entry.label.toLowerCase();
    if (seen.has(key)) {
      return;
    }

    seen.add(key);
    deduped.push(entry);
  });

  return { normalized: deduped, hadLegacy };
};

const SectionSkeleton = ({ title, subtitle }: { title: string; subtitle: string }) => (
  <section className="glass-card min-h-72 animate-pulse p-5 sm:p-6">
    <div className="mb-4 flex items-center justify-between">
      <div>
        <div className="h-4 w-32 rounded-full bg-white/30" />
        <div className="mt-2 h-6 w-48 rounded-full bg-white/40" />
      </div>
      <div className="h-4 w-20 rounded-full bg-white/25" />
    </div>
    <div className="space-y-3">
      <div className="h-4 w-3/4 rounded-full bg-white/25" />
      <div className="h-4 w-2/3 rounded-full bg-white/25" />
      <div className="h-4 w-4/5 rounded-full bg-white/25" />
    </div>
    <p className="mt-6 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-300">
      {title} - {subtitle}
    </p>
  </section>
);

export function WeatherDashboard() {
  const [weather, setWeather] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [temperatureUnit, setTemperatureUnit] = useLocalStorage<TemperatureUnit>(
    'weather-temperature-unit',
    'c',
  );
  const [timeMode, setTimeMode] = useLocalStorage<TimeMode>('weather-time-mode', 'location');
  const [windSpeedUnit, setWindSpeedUnit] = useLocalStorage<WindSpeedUnit>(
    'weather-wind-speed-unit',
    'ms',
  );
  const [autoRefreshInterval, setAutoRefreshInterval] = useLocalStorage<number | null>(
    'weather-auto-refresh',
    null,
  );
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isOnline = useOnlineStatus();
  const [storedRecentSearches, setStoredRecentSearches] = useLocalStorage<
    RecentSearchEntry[] | string[]
  >('weather-recent-searches', []);
  const [airQuality, setAirQuality] = useState<AirQualityData | null>(null);
  const [airQualityLoading, setAirQualityLoading] = useState(false);
  const [favorites, setFavorites] = useLocalStorage<FavoriteEntry[]>('weather-favorites', []);
  const favoritePreviews = useFavoritesWeather(favorites);
  const { getLocation, isLocating, geoError, clearGeoError } = useGeolocation();
  const { isDark, toggleTheme } = useDarkMode();
  const {
    suggestions,
    isLoading: suggestionsLoading,
    error: suggestionsError,
  } = useLocationAutocomplete(searchQuery);
  const weatherCondition = weather?.current.condition.main;
  const settingsRef = useRef<HTMLDivElement>(null);
  const weatherAbortRef = useRef<AbortController | null>(null);
  const aqiAbortRef = useRef<AbortController | null>(null);
  const { normalized: recentSearches, hadLegacy } = useMemo(
    () => normalizeRecentSearches(storedRecentSearches as Array<RecentSearchEntry | string>),
    [storedRecentSearches],
  );

  const gradient = useMemo(
    () => getWeatherGradient(weatherCondition),
    [weatherCondition],
  );

  const headline = useMemo(
    () => getWeatherHeadline(weatherCondition),
    [weatherCondition],
  );

  useEffect(() => {
    if (hadLegacy) {
      setStoredRecentSearches(recentSearches);
    }
  }, [hadLegacy, recentSearches, setStoredRecentSearches]);

  useEffect(() => {
    setAutoRefreshInterval((stored) =>
      stored == null || stored === 1800000 || stored === 3600000 ? stored : 1800000
    );
  }, [setAutoRefreshInterval]);

  const saveRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      setStoredRecentSearches((prev) => {
        const current = normalizeRecentSearches(prev as Array<RecentSearchEntry | string>).normalized;
        const trimmedLabel = entry.label.trim();
        const sanitizedEntry = { ...entry, label: trimmedLabel };
        const normalizedLabel = trimmedLabel.toLowerCase();
        const next = [
          sanitizedEntry,
          ...current.filter((item) => {
            const itemLabel = item.label.trim().toLowerCase();
            const entryKey = sanitizedEntry.dedupeKey || sanitizedEntry.id || normalizedLabel;
            const itemKey = item.dedupeKey || item.id || itemLabel;

            return itemKey !== entryKey && itemLabel !== normalizedLabel;
          }),
        ];

        return next.slice(0, MAX_RECENT_SEARCHES);
      });
    },
    [setStoredRecentSearches],
  );

  const loadAirQuality = useCallback(
    async (
      coords: { lat: number; lon: number },
      options?: { silent?: boolean; bypassCache?: boolean },
    ) => {
      aqiAbortRef.current?.abort();
      const controller = new AbortController();
      aqiAbortRef.current = controller;

      if (!options?.silent) {
        setAirQuality(null);
        setAirQualityLoading(true);
      }
      try {
        const data = await getAirQuality(coords, {
          signal: controller.signal,
          bypassCache: options?.bypassCache,
        });
        if (!controller.signal.aborted) {
          setAirQuality(data);
        }
      } catch {
        // Air quality is non-critical, fail silently
        if (!controller.signal.aborted && !options?.silent) {
          setAirQuality(null);
        }
      } finally {
        if (!controller.signal.aborted && !options?.silent) {
          setAirQualityLoading(false);
        }
      }
    },
    [],
  );

  const loadCoordsWeather = useCallback(
    async (
      coords: { lat: number; lon: number },
      label: string,
      options?: { silent?: boolean; bypassCache?: boolean; location?: LocationLabelOverride },
    ) => {
      weatherAbortRef.current?.abort();
      const controller = new AbortController();
      weatherAbortRef.current = controller;

      if (!options?.silent) {
        setLoading(true);
        setError(null);
        clearGeoError();
        setSearchQuery(label);
      }

      try {
        const data = await getWeatherByCoords(coords, {
          signal: controller.signal,
          bypassCache: options?.bypassCache,
          location: options?.location,
        });
        if (controller.signal.aborted) {
          return;
        }
        setWeather(data);
        setLastUpdated(new Date());
        if (!options?.silent) {
          saveRecentSearch(createCoordsEntry(coords, label));
        }
        void loadAirQuality(coords, {
          silent: options?.silent,
          bypassCache: options?.bypassCache,
        });
      } catch (caughtError) {
        if (!controller.signal.aborted && !options?.silent) {
          setError(getErrorMessage(caughtError));
        }
      } finally {
        if (!controller.signal.aborted && !options?.silent) {
          setLoading(false);
        }
      }
    },
    [clearGeoError, saveRecentSearch, loadAirQuality],
  );

  const isFavorite = useMemo(() => {
    if (!weather) return false;
    return favorites.some(
      (f) =>
        Math.abs(f.coordinates.lat - weather.current.coordinates.lat) < 0.001 &&
        Math.abs(f.coordinates.lon - weather.current.coordinates.lon) < 0.001
    );
  }, [weather, favorites]);

  const toggleFavorite = useCallback(() => {
    if (!weather) return;

    const { coordinates, name, country } = weather.current;
    const label = formatRecentLabel(name, country);

    if (isFavorite) {
      setFavorites((prev) =>
        prev.filter(
          (f) =>
            !(Math.abs(f.coordinates.lat - coordinates.lat) < 0.001 &&
              Math.abs(f.coordinates.lon - coordinates.lon) < 0.001)
        )
      );
    } else {
      const newFavorite: FavoriteEntry = {
        id: `fav:${coordinates.lat.toFixed(3)}:${coordinates.lon.toFixed(3)}`,
        name,
        country,
        coordinates,
        label,
      };
      setFavorites((prev) => [newFavorite, ...prev].slice(0, 8));
    }
  }, [weather, isFavorite, setFavorites]);

  const handleFavoriteSelect = useCallback(
    (entry: FavoriteEntry) => {
      void loadCoordsWeather(entry.coordinates, entry.label, {
        location: { name: entry.name, country: entry.country },
      });
    },
    [loadCoordsWeather]
  );

  const handleFavoriteRemove = useCallback(
    (id: string) => {
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    },
    [setFavorites]
  );

  const loadCityWeather = useCallback(async (city: string) => {
    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;

    setLoading(true);
    setError(null);
    clearGeoError();
    setSearchQuery(city);

    try {
      const [suggestion] = await searchLocations(city, 1, { signal: controller.signal });
      if (controller.signal.aborted) {
        return;
      }

      if (!suggestion) {
        setError(`No weather location found for "${city}". Try a nearby city or a more specific search.`);
        setLoading(false);
        return;
      }

      const data = await getWeatherByLocation(suggestion, { signal: controller.signal });
      if (controller.signal.aborted) {
        return;
      }
      setWeather(data);
      setLastUpdated(new Date());
      const entry = createLocationEntry(suggestion);
      saveRecentSearch(entry);
      setSearchQuery(entry.label);
      void loadAirQuality({ lat: suggestion.latitude, lon: suggestion.longitude });
    } catch (caughtError) {
      if (!controller.signal.aborted) {
        setError(getErrorMessage(caughtError));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [clearGeoError, saveRecentSearch, loadAirQuality]);

  const loadLocationWeather = useCallback(async (suggestion: LocationSuggestion) => {
    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;

    setLoading(true);
    setError(null);
    clearGeoError();
    setSearchQuery(suggestion.label);

    try {
      const data = await getWeatherByLocation(suggestion, { signal: controller.signal });
      if (controller.signal.aborted) {
        return;
      }
      setWeather(data);
      setLastUpdated(new Date());
      const entry = createLocationEntry(suggestion);
      saveRecentSearch(entry);
      setSearchQuery(entry.label);
      void loadAirQuality({ lat: suggestion.latitude, lon: suggestion.longitude });
    } catch (caughtError) {
      if (!controller.signal.aborted) {
        setError(getErrorMessage(caughtError));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [clearGeoError, saveRecentSearch, loadAirQuality]);

  const loadCurrentLocation = useCallback(async () => {
    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;

    setLoading(true);
    setError(null);
    clearGeoError();

    try {
      const coords = await getLocation();
      if (controller.signal.aborted) {
        return;
      }
      const data = await getWeatherByCoords(coords, { signal: controller.signal });
      if (controller.signal.aborted) {
        return;
      }
      setWeather(data);
      setLastUpdated(new Date());
      const recentLabel = formatRecentLabel(data.current.name, data.current.country);
      saveRecentSearch(createCoordsEntry(coords, recentLabel));
      setSearchQuery(recentLabel);
      void loadAirQuality(coords);
    } catch (caughtError) {
      if (!controller.signal.aborted) {
        setError(getErrorMessage(caughtError));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [clearGeoError, getLocation, saveRecentSearch, loadAirQuality]);

  const handleRecentSearchSelect = useCallback(
    (entry: RecentSearchEntry) => {
      if (entry.kind === 'coords' && entry.coords) {
        void loadCoordsWeather(entry.coords, entry.label);
        return;
      }

      if (entry.kind === 'location' && entry.location) {
        void loadLocationWeather(entry.location);
        return;
      }

      const query = entry.query ?? entry.label;
      if (query) {
        void loadCityWeather(query);
      }
    },
    [loadCoordsWeather, loadLocationWeather, loadCityWeather],
  );

  const currentHourlyIndex = weather?.currentHourlyIndex ?? 0;
  const hourlyOverview = useMemo(
    () => weather?.hourly.slice(currentHourlyIndex, currentHourlyIndex + 8) ?? [],
    [currentHourlyIndex, weather],
  );
  const weeklyOverview = useMemo(() => weather?.daily.slice(0, 7) ?? [], [weather]);
  const hourlyChart = useMemo(
    () => weather?.hourly.slice(currentHourlyIndex, currentHourlyIndex + 30) ?? [],
    [currentHourlyIndex, weather],
  );
  const extraMetrics = useMemo(() => {
    if (!weather) {
      return [];
    }

    const formatValue = (value: number | null | undefined, formatter: (value: number) => string) =>
      value == null || Number.isNaN(value) ? 'n/a' : formatter(value);

    return [
      {
        icon: Gauge,
        label: 'Pressure',
        value: formatValue(weather.current.pressure, (value) => `${Math.round(value)} hPa`),
      },
      {
        icon: Eye,
        label: 'Visibility',
        value: formatValue(weather.current.visibilityKm, (value) => `${value.toFixed(1)} km`),
      },
      {
        icon: Cloud,
        label: 'Cloud cover',
        value: formatValue(weather.current.cloudCover, (value) => `${Math.round(value)}%`),
      },
      {
        icon: Wind,
        label: 'Wind gusts',
        value: formatValue(weather.current.windGust, (value) => formatSpeed(value, windSpeedUnit)),
      },
      {
        icon: CloudRain,
        label: 'Rain rate',
        value: formatValue(weather.current.precipitationRate, (value) => `${value.toFixed(1)} mm/h`),
      },
      {
        icon: Compass,
        label: 'Wind direction',
        value: formatWindDirection(weather.current.windDirection),
      },
      {
        icon: Sun,
        label: 'UV Index',
        value: formatValue(weather.current.uvIndex, (value) => {
          const { label } = getUvLevel(value);
          return `${formatUvIndex(value)} - ${label}`;
        }),
      },
    ];
  }, [weather, windSpeedUnit]);

  const alerts = useMemo(
    () => (weather ? checkAlerts(weather, { temperatureUnit, windSpeedUnit }) : []),
    [weather, temperatureUnit, windSpeedUnit],
  );

  useEffect(() => {
    if (recentSearches.length > 0) {
      handleRecentSearchSelect(recentSearches[0]);
    } else {
      void loadCityWeather(DEFAULT_CITY);
    }

    return () => {
      weatherAbortRef.current?.abort();
      aqiAbortRef.current?.abort();
    };
    // Initial load only; recentSearches is intentionally read as a starting hint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isSettingsOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setIsSettingsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSettingsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isSettingsOpen]);

  const refreshWeather = useCallback(async () => {
    if (!weather) return;

    const { coordinates, name, country, timezone } = weather.current;
    const label = formatRecentLabel(name, country);
    setIsRefreshing(true);
    try {
      await loadCoordsWeather(coordinates, label, {
        silent: true,
        bypassCache: true,
        location: { name, country, timezone },
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [weather, loadCoordsWeather]);

  useAutoRefresh(refreshWeather, autoRefreshInterval);

  return (
    <main className={`relative min-h-screen overflow-hidden bg-gradient-to-br ${gradient} px-3 py-3 text-slate-900 transition-colors duration-700 dark:text-white sm:px-5 sm:py-4 lg:px-6`}>
      <AnimatedWeatherBackground condition={weather?.current.condition.main} />
      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-3 sm:gap-3.5">
        <header className="relative z-30 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/75 dark:text-sky-100/70">
              Open-Meteo Dashboard
            </p>
            <h1 className="mt-1 text-2xl font-black tracking-normal text-white sm:text-3xl">
              {headline}
            </h1>
          </div>
          <div className="relative flex items-center gap-2.5">
            <InfoButton />
            <div className="relative" ref={settingsRef}>
              <button
                aria-expanded={isSettingsOpen}
                aria-haspopup="dialog"
                aria-label="Settings"
                className="control-glass flex h-10 w-10 items-center justify-center"
                onClick={() => setIsSettingsOpen((current) => !current)}
                title="Settings"
                type="button"
              >
                <Settings2 className="h-4 w-4" />
              </button>
              {isSettingsOpen && (
                <div
                  aria-label="Settings"
                  className="absolute -left-[50px] top-full z-50 mt-2 w-[min(calc(100vw-1.5rem),18rem)] rounded-2xl border border-white/25 bg-white/95 p-4 text-slate-900 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-slate-950/95 dark:text-white md:left-auto md:right-0 md:mt-3 md:w-64"
                  role="dialog"
                >
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
                      Time Mode
                    </p>
                    <div className="mt-2 inline-flex w-full rounded-full bg-white/40 p-1 dark:bg-white/10">
                      {(['location', 'device'] as const).map((option) => (
                        <button
                          className={`flex-1 rounded-full px-3 py-2 text-xs font-semibold transition ${
                            timeMode === option
                              ? 'bg-slate-950 text-white dark:bg-sky-400 dark:text-slate-950'
                              : 'text-slate-700 hover:bg-white/40 dark:text-slate-300 dark:hover:bg-white/10'
                          }`}
                          key={option}
                          onClick={() => setTimeMode(option)}
                          type="button"
                        >
                          {option === 'location' ? 'Location' : 'Device'}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      {timeMode === 'location'
                        ? 'Times follow the forecast location.'
                        : 'Times follow your device clock.'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
                      Temperature
                    </p>
                    <div className="mt-2 inline-flex w-full rounded-full bg-white/40 p-1 dark:bg-white/10">
                      {(['c', 'f'] as const).map((option) => (
                        <button
                          className={`flex-1 rounded-full px-3 py-2 text-xs font-semibold transition ${
                            temperatureUnit === option
                              ? 'bg-slate-950 text-white dark:bg-sky-400 dark:text-slate-950'
                              : 'text-slate-700 hover:bg-white/40 dark:text-slate-300 dark:hover:bg-white/10'
                          }`}
                          key={option}
                          onClick={() => setTemperatureUnit(option)}
                          type="button"
                        >
                          {option === 'c' ? '\u00b0C' : '\u00b0F'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
                      Wind Speed
                    </p>
                    <div className="mt-2 inline-flex w-full rounded-full bg-white/40 p-1 dark:bg-white/10">
                      {(['ms', 'kmh', 'mph'] as const).map((option) => (
                        <button
                          className={`flex-1 rounded-full px-3 py-2 text-xs font-semibold transition ${
                            windSpeedUnit === option
                              ? 'bg-slate-950 text-white dark:bg-sky-400 dark:text-slate-950'
                              : 'text-slate-700 hover:bg-white/40 dark:text-slate-300 dark:hover:bg-white/10'
                          }`}
                          key={option}
                          onClick={() => setWindSpeedUnit(option)}
                          type="button"
                        >
                          {option === 'ms' ? 'm/s' : option === 'kmh' ? 'km/h' : 'mph'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
                      Auto Refresh
                    </p>
                    <div className="mt-2 inline-flex w-full rounded-full bg-white/40 p-1 dark:bg-white/10">
                      {AUTO_REFRESH_OPTIONS.map((option) => (
                        <button
                          className={`flex-1 rounded-full px-3 py-2 text-xs font-semibold transition ${
                            autoRefreshInterval === option.value
                              ? 'bg-slate-950 text-white dark:bg-sky-400 dark:text-slate-950'
                              : 'text-slate-700 hover:bg-white/40 dark:text-slate-300 dark:hover:bg-white/10'
                          }`}
                          key={option.value ?? 'off'}
                          onClick={() => setAutoRefreshInterval(option.value)}
                          type="button"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              )}
            </div>
            <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
          </div>
        </header>

        <section className="glass-card relative z-20 p-3 hover:translate-y-0 sm:p-4">
          <SearchBar
            loading={loading}
            locating={isLocating}
            onLocate={loadCurrentLocation}
            onQueryChange={setSearchQuery}
            onSearch={loadCityWeather}
            onSuggestionSelect={loadLocationWeather}
            query={searchQuery}
            suggestions={suggestions}
            suggestionsError={suggestionsError}
            suggestionsLoading={suggestionsLoading}
          />
          <FavoritesBar
            favorites={favorites}
            onCompare={() => setIsCompareOpen(true)}
            onRemove={handleFavoriteRemove}
            onSelect={handleFavoriteSelect}
            previews={favoritePreviews}
            temperatureUnit={temperatureUnit}
          />
          <div className="mt-2.5">
            <RecentSearches
              onClear={() => setStoredRecentSearches([])}
              onSelect={handleRecentSearchSelect}
              searches={recentSearches}
            />
          </div>
        </section>

        {!isOnline && (
          <div
            className="flex items-center gap-2 rounded-2xl border border-amber-200/70 bg-amber-50/85 px-4 py-2.5 text-xs font-semibold text-amber-900 shadow-sm backdrop-blur-sm dark:border-amber-400/20 dark:bg-amber-950/55 dark:text-amber-100"
            role="status"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>You&apos;re offline — showing cached weather data where available.</span>
          </div>
        )}
        {error && <ErrorBanner message={error} />}
        {geoError && !error && !loading && <ErrorBanner message={geoError} />}
        {!loading && weather && (
          <AlertBanner
            alerts={alerts}
            key={`${weather.current.coordinates.lat.toFixed(3)}:${weather.current.coordinates.lon.toFixed(3)}`}
          />
        )}

        {loading && <LoadingState />}

        {!loading && weather && (
          <>
            <div className="relative z-0 grid gap-3 sm:gap-3.5 lg:grid-cols-[1fr_1.55fr] lg:items-start">
              <div className="space-y-3">
                <CurrentWeatherCard
                  weather={weather.current}
                  precipitationChance={weather.hourly[currentHourlyIndex]?.precipitationChance}
                  temperatureUnit={temperatureUnit}
                  timeMode={timeMode}
                  windSpeedUnit={windSpeedUnit}
                  isFavorite={isFavorite}
                  onToggleFavorite={toggleFavorite}
                />
                <AirQualityCard data={airQuality} loading={airQualityLoading} />
              </div>
              <Suspense fallback={<SectionSkeleton title="Planning View" subtitle="Loading forecast" />}>
                <ForecastDetails
                  allHourly={weather.hourly}
                  hourly={hourlyOverview}
                  weekly={weeklyOverview}
                  timezone={weather.current.timezone}
                  temperatureUnit={temperatureUnit}
                  timeMode={timeMode}
                  windSpeedUnit={windSpeedUnit}
                />
              </Suspense>
            </div>
            <section className="glass-card p-3.5 sm:p-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
                    Extra Conditions
                  </p>
                  <h2 className="mt-1 text-lg font-black text-slate-950 dark:text-white sm:text-xl">
                    Metrics Snapshot
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <UpdatedLabel lastUpdated={lastUpdated} />
                  <button
                    aria-label="Refresh weather data"
                    className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/35 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-white/55 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/20"
                    disabled={isRefreshing || !isOnline}
                    onClick={() => void refreshWeather()}
                    title={isOnline ? 'Refresh weather now' : 'Offline'}
                    type="button"
                  >
                    <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                    <span>{isRefreshing ? 'Refreshing' : 'Refresh'}</span>
                  </button>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
                {extraMetrics.map((metric) => (
                  <MetricCard
                    icon={metric.icon}
                    key={metric.label}
                    label={metric.label}
                    value={metric.value}
                  />
                ))}
              </div>
            </section>
            <div className="grid gap-3 sm:gap-3.5 lg:grid-cols-2">
              <Suspense fallback={<SectionSkeleton title="Hourly Temperature" subtitle="Loading chart" />}>
                <HourlyChart
                  hourly={hourlyChart}
                  temperatureUnit={temperatureUnit}
                  timeMode={timeMode}
                  windSpeedUnit={windSpeedUnit}
                  timezone={weather.current.timezone}
                />
              </Suspense>
              <Suspense fallback={<SectionSkeleton title="Live Precipitation" subtitle="Loading radar" />}>
                <RainRadarMap
                  coordinates={weather.current.coordinates}
                  locationName={weather.current.name}
                  temperatureUnit={temperatureUnit}
                  windSpeedUnit={windSpeedUnit}
                />
              </Suspense>
            </div>
          </>
        )}
      </div>
      <CompareCitiesModal
        favorites={favorites}
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        onSelectCity={handleFavoriteSelect}
        previews={favoritePreviews}
        temperatureUnit={temperatureUnit}
        windSpeedUnit={windSpeedUnit}
      />
    </main>
  );
}
