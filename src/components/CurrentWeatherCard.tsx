import { memo } from 'react';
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

      <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl bg-white/30 px-3 py-2.5 dark:bg-white/10">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <Sunrise className="h-3.5 w-3.5" />
            <p>Sunrise</p>
          </div>
          <p className="mt-1 text-sm font-bold text-slate-950 dark:text-white">
            {formatTime(weather.sunrise, { timeZone: weather.timezone, mode: timeMode })}
          </p>
        </div>
        <div className="rounded-xl bg-white/30 px-3 py-2.5 dark:bg-white/10">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <Sunset className="h-3.5 w-3.5" />
            <p>Sunset</p>
          </div>
          <p className="mt-1 text-sm font-bold text-slate-950 dark:text-white">
            {formatTime(weather.sunset, { timeZone: weather.timezone, mode: timeMode })}
          </p>
        </div>
      </div>
    </section>
  );
});
