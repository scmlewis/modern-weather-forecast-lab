import { CloudRain, Droplets, Sun, Wind, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { FavoriteEntry, WeatherBundle } from '../types/weather';
import {
  formatSpeed,
  formatUvIndex,
  roundTemp,
  titleCase,
  type TemperatureUnit,
  type WindSpeedUnit,
} from '../utils/format';

interface CompareCitiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  favorites: FavoriteEntry[];
  previews: Record<string, WeatherBundle>;
  temperatureUnit: TemperatureUnit;
  windSpeedUnit: WindSpeedUnit;
  onSelectCity: (entry: FavoriteEntry) => void;
}

export function CompareCitiesModal({
  isOpen,
  onClose,
  favorites,
  previews,
  temperatureUnit,
  windSpeedUnit,
  onSelectCity,
}: CompareCitiesModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        aria-label="Compare favorite cities"
        className="relative max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/25 bg-white/90 p-5 shadow-2xl dark:border-white/10 dark:bg-slate-950/90 sm:p-6"
        ref={modalRef}
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-slate-200/70 pb-3 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
              Side by Side
            </p>
            <h2 className="mt-0.5 text-xl font-black text-slate-950 dark:text-white">
              Compare Favorite Cities
            </h2>
          </div>
          <button
            aria-label="Close comparison"
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-black/10 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            onClick={onClose}
            title="Close"
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((fav) => {
            const bundle = previews[fav.id];
            const current = bundle?.current;
            const precipChance = bundle?.hourly[bundle.currentHourlyIndex]?.precipitationChance;

            return (
              <div
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5"
                key={fav.id}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-black text-slate-950 dark:text-white">
                        {fav.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{fav.country}</p>
                    </div>
                    {current && (
                      <span className="text-3xl" role="img" aria-label={current.condition.description}>
                        {current.condition.icon}
                      </span>
                    )}
                  </div>

                  {current ? (
                    <>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-950 dark:text-white">
                          {roundTemp(current.temperature, temperatureUnit)}
                        </span>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Feels {roundTemp(current.feelsLike, temperatureUnit)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {titleCase(current.condition.description)}
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-200">
                        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100/80 px-2.5 py-1.5 dark:bg-white/5">
                          <Droplets className="h-3.5 w-3.5 text-sky-500" />
                          <span>{current.humidity}%</span>
                        </div>
                        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100/80 px-2.5 py-1.5 dark:bg-white/5">
                          <Wind className="h-3.5 w-3.5 text-teal-500" />
                          <span>{formatSpeed(current.windSpeed, windSpeedUnit)}</span>
                        </div>
                        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100/80 px-2.5 py-1.5 dark:bg-white/5">
                          <CloudRain className="h-3.5 w-3.5 text-blue-500" />
                          <span>{precipChance != null ? `${precipChance}%` : 'n/a'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 rounded-xl bg-slate-100/80 px-2.5 py-1.5 dark:bg-white/5">
                          <Sun className="h-3.5 w-3.5 text-amber-500" />
                          <span>UV {formatUvIndex(current.uvIndex)}</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="mt-4 space-y-2 animate-pulse">
                      <div className="h-7 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
                      <div className="h-4 w-32 rounded-full bg-slate-200 dark:bg-slate-800" />
                    </div>
                  )}
                </div>

                <button
                  className="mt-4 w-full rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
                  onClick={() => {
                    onSelectCity(fav);
                    onClose();
                  }}
                  type="button"
                >
                  Open Forecast
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
