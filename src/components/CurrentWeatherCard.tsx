import { memo, useMemo } from 'react';
import { CloudRain, Droplets, Eye, MapPin, Star, Sunrise, Sunset, Wind } from 'lucide-react';
import type { CurrentWeather } from '../types/weather';
import {
  formatSpeed,
  formatTime,
  roundTemp,
  type TemperatureUnit,
  type TimeMode,
  type WindSpeedUnit,
  titleCase,
} from '../utils/format';

interface CurrentWeatherCardProps {
  weather: CurrentWeather;
  precipitationChance?: number;
  temperatureUnit?: TemperatureUnit;
  timeMode?: TimeMode;
  windSpeedUnit?: WindSpeedUnit;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

const parseTimestampMs = (value: string): number => {
  if (!value) return Number.NaN;
  return Date.parse(value);
};

const formatDuration = (minutes: number): string => {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
};

const computeSunProgress = (currentTime: string, sunrise: string, sunset: string) => {
  const nowMs = parseTimestampMs(currentTime);
  const riseMs = parseTimestampMs(sunrise);
  const setMs = parseTimestampMs(sunset);

  if (Number.isNaN(nowMs) || Number.isNaN(riseMs) || Number.isNaN(setMs) || setMs <= riseMs) {
    return null;
  }

  const totalMinutes = (setMs - riseMs) / 60000;
  const elapsedMinutes = (nowMs - riseMs) / 60000;
  const rawProgress = elapsedMinutes / totalMinutes;
  const clamped = Math.min(1, Math.max(0, rawProgress));
  const isDaytime = nowMs >= riseMs && nowMs <= setMs;
  const remainingMinutes = Math.max(0, (setMs - nowMs) / 60000);

  let statusLabel: string;
  if (isDaytime) {
    statusLabel = `${formatDuration(remainingMinutes)} daylight left`;
  } else if (nowMs < riseMs) {
    statusLabel = `Sunrise in ${formatDuration((riseMs - nowMs) / 60000)}`;
  } else {
    statusLabel = 'After sunset';
  }

  return {
    progress: clamped,
    isDaytime,
    daylightLabel: `${formatDuration(totalMinutes)} daylight`,
    statusLabel,
  };
};

export const CurrentWeatherCard = memo(function CurrentWeatherCard({
  weather,
  precipitationChance,
  temperatureUnit = 'c',
  timeMode = 'location',
  windSpeedUnit = 'ms',
  isFavorite = false,
  onToggleFavorite,
}: CurrentWeatherCardProps) {
  const precipitationValue = precipitationChance == null ? 'n/a' : `${precipitationChance}%`;
  const details = [
    {
      icon: Droplets,
      label: 'Humidity',
      value: `${weather.humidity}%`,
    },
    {
      icon: Wind,
      label: 'Wind',
      value: formatSpeed(weather.windSpeed, windSpeedUnit),
    },
    {
      icon: Eye,
      label: 'Condition',
      value: titleCase(weather.condition.main),
    },
    {
      icon: CloudRain,
      label: 'Precip',
      value: precipitationValue,
    },
  ];

  const sunInfo = useMemo(
    () => computeSunProgress(weather.currentTime, weather.sunrise, weather.sunset),
    [weather.currentTime, weather.sunrise, weather.sunset],
  );

  // Semi-ellipse arc geometry: center (100, 52), rx = 82, ry = 42
  const sunPosition = useMemo(() => {
    const progress = sunInfo?.progress ?? 0.5;
    const angle = Math.PI * (1 - progress);
    return {
      x: 100 + 82 * Math.cos(angle),
      y: 52 - 42 * Math.sin(angle),
    };
  }, [sunInfo?.progress]);

  return (
    <section className="glass-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <MapPin className="h-4 w-4" />
            <span>
              {weather.name}, {weather.country}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {titleCase(weather.condition.description)}
          </p>
        </div>
        {onToggleFavorite && (
          <button
            aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className={`rounded-full p-1.5 transition ${
              isFavorite
                ? 'text-amber-500 hover:text-amber-600'
                : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300'
            }`}
            onClick={onToggleFavorite}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            type="button"
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      <div className="mt-3.5 grid gap-3 md:grid-cols-[1.05fr_1fr] md:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-4 md:block">
            <p className="text-5xl font-black leading-none text-slate-950 dark:text-white sm:text-6xl">
              {roundTemp(weather.temperature, temperatureUnit)}
            </p>
            <div
              aria-label={weather.condition.description}
              className="flex items-center justify-end text-5xl drop-shadow-lg md:hidden"
              role="img"
            >
              {weather.condition.icon}
            </div>
          </div>
          <p className="text-xs font-medium text-slate-800 dark:text-slate-200 sm:text-sm">
            Feels like {roundTemp(weather.feelsLike, temperatureUnit)}
          </p>
        </div>
        <div
          aria-label={weather.condition.description}
          className="hidden items-center justify-end text-6xl drop-shadow-lg md:flex"
          role="img"
        >
          {weather.condition.icon}
        </div>
      </div>

      <div className="mt-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
          Core Conditions
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2.5">
          {details.map(({ icon: Icon, label, value }) => (
            <div
              className="min-w-0 rounded-2xl border border-white/15 bg-white/30 p-3 shadow-sm dark:border-white/10 dark:bg-white/10"
              key={label}
            >
              <div className="flex h-full flex-col justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <div className="grid h-7 w-7 flex-none place-items-center rounded-lg bg-white/35 text-sky-700 dark:bg-white/10 dark:text-sky-200">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em]">{label}</p>
                </div>
                <p className="text-lg font-black leading-none text-slate-950 dark:text-white sm:text-xl">
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-white/15 bg-white/30 p-3 dark:border-white/10 dark:bg-white/10">
        {sunInfo && (
          <div className="mb-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
              <span>{sunInfo.daylightLabel}</span>
              <span>{sunInfo.statusLabel}</span>
            </div>
            <svg
              aria-hidden="true"
              className="mt-1 h-14 w-full overflow-visible"
              viewBox="0 0 200 60"
            >
              {/* Horizon line */}
              <line
                stroke="currentColor"
                strokeDasharray="2 3"
                strokeOpacity={0.25}
                strokeWidth={1}
                x1={10}
                x2={190}
                y1={52}
                y2={52}
              />
              {/* Full daylight arc */}
              <path
                d="M 18 52 A 82 42 0 0 1 182 52"
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.2}
                strokeWidth={2.5}
              />
              {/* Elapsed daylight arc */}
              {sunInfo.progress > 0 && (
                <path
                  d="M 18 52 A 82 42 0 0 1 182 52"
                  fill="none"
                  pathLength={100}
                  stroke="#f59e0b"
                  strokeDasharray={`${sunInfo.progress * 100} 100`}
                  strokeLinecap="round"
                  strokeWidth={2.5}
                />
              )}
              {/* Sun marker */}
              <circle
                cx={sunPosition.x}
                cy={sunPosition.y}
                fill={sunInfo.isDaytime ? '#f59e0b' : '#94a3b8'}
                opacity={0.25}
                r={8}
              />
              <circle
                cx={sunPosition.x}
                cy={sunPosition.y}
                fill={sunInfo.isDaytime ? '#fbbf24' : '#cbd5e1'}
                r={4.5}
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </svg>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="flex items-center justify-between rounded-xl bg-white/30 px-3 py-2 dark:bg-white/10">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Sunrise className="h-3.5 w-3.5 text-amber-500" />
              <span>Sunrise</span>
            </div>
            <span className="font-bold text-slate-950 dark:text-white">
              {formatTime(weather.sunrise, { timeZone: weather.timezone, mode: timeMode })}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-white/30 px-3 py-2 dark:bg-white/10">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Sunset className="h-3.5 w-3.5 text-orange-500" />
              <span>Sunset</span>
            </div>
            <span className="font-bold text-slate-950 dark:text-white">
              {formatTime(weather.sunset, { timeZone: weather.timezone, mode: timeMode })}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
});
