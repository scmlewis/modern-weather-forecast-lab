import {
  CalendarDays,
  ChevronDown,
  Clock3,
  CloudRain,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
} from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import type { DailyForecast, ForecastPoint } from '../types/weather';
import {
  formatDay,
  formatHour,
  formatSpeed,
  formatTime,
  formatUvIndex,
  getTimeZoneLabel,
  getUvLevel,
  roundTemp,
  type TemperatureUnit,
  type TimeMode,
  type WindSpeedUnit,
  titleCase,
} from '../utils/format';

interface ForecastDetailsProps {
  hourly: ForecastPoint[];
  allHourly?: ForecastPoint[];
  weekly: DailyForecast[];
  timezone?: string;
  temperatureUnit?: TemperatureUnit;
  timeMode?: TimeMode;
  windSpeedUnit?: WindSpeedUnit;
}

type ForecastMode = 'today' | 'week';

const dayLabel = (formattedDay: string, index: number) => {
  if (index === 0) {
    return 'Today';
  }

  if (index === 1) {
    return 'Tomorrow';
  }

  return formattedDay.split(',')[0];
};

export const ForecastDetails = memo(function ForecastDetails({
  hourly,
  allHourly = [],
  weekly,
  timezone,
  temperatureUnit = 'c',
  timeMode = 'location',
  windSpeedUnit = 'ms',
}: ForecastDetailsProps) {
  const [mode, setMode] = useState<ForecastMode>('today');
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const timeZoneLabel = getTimeZoneLabel(timezone, timeMode);
  const timeHeader = timeZoneLabel ? `Time (${timeZoneLabel})` : 'Time';

  const hourlyByDate = useMemo(() => {
    const map = new Map<string, ForecastPoint[]>();
    for (const point of allHourly) {
      const dateKey = point.time.split('T')[0];
      const existing = map.get(dateKey);
      if (existing) {
        existing.push(point);
      } else {
        map.set(dateKey, [point]);
      }
    }
    return map;
  }, [allHourly]);

  return (
    <section className="glass-card overflow-hidden p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-white/20 pb-3 dark:border-white/10 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
            Planning View
          </p>
          <h2 className="mt-1 text-lg font-black text-slate-950 dark:text-white sm:text-xl">
            Hourly and Weekly Outlook
          </h2>
        </div>

        <div className="inline-flex w-fit rounded-full bg-white/25 p-1 dark:bg-white/10">
          {(['today', 'week'] as const).map((option) => (
            <button
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                mode === option
                  ? 'bg-slate-950 text-white shadow-lg dark:bg-sky-400 dark:text-slate-950'
                  : 'text-slate-700 hover:bg-white/30 dark:text-slate-300 dark:hover:bg-white/10'
              }`}
              key={option}
              onClick={() => setMode(option)}
              type="button"
            >
              {option === 'today' ? <Clock3 className="h-3.5 w-3.5" /> : <CalendarDays className="h-3.5 w-3.5" />}
              {option === 'today' ? 'Today' : 'Week'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'today' ? (
        <div className="mt-3 grid gap-1.5">
          <div className="hidden grid-cols-[1fr_0.6fr_0.95fr_0.8fr_0.9fr] justify-items-center px-3 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:grid sm:text-center">
            <span>{timeHeader}</span>
            <span>Sky</span>
            <span>Temp</span>
            <span>Rain</span>
            <span>Wind</span>
          </div>
          {hourly.map((point, index) => (
            <article
              className={`flex flex-col gap-2 rounded-xl px-3.5 py-2.5 transition hover:-translate-y-0.5 sm:grid sm:grid-cols-[1fr_0.6fr_0.95fr_0.8fr_0.9fr] sm:items-center sm:text-center ${
                index % 2 === 0
                  ? 'bg-white/30 hover:bg-white/45 dark:bg-white/10 dark:hover:bg-white/15'
                  : 'bg-white/40 hover:bg-white/50 dark:bg-white/15 dark:hover:bg-white/20'
              }`}
              key={point.time}
            >
              <div className="flex items-center justify-between gap-3 sm:block sm:text-center">
                <div className="sm:flex sm:flex-col sm:items-center">
                  <p className="text-sm font-black text-slate-950 dark:text-white">
                    {index === 0 ? 'Now' : formatHour(point.time, { timeZone: timezone, mode: timeMode })}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {titleCase(point.condition.description)}
                  </p>
                </div>
                <div className="text-2xl sm:hidden" role="img" aria-label={point.condition.description}>
                  {point.condition.icon}
                </div>
              </div>
              <div className="hidden text-2xl sm:block" role="img" aria-label={point.condition.description}>
                {point.condition.icon}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:contents">
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap sm:justify-center">
                  <Thermometer className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                  {roundTemp(point.temperature, temperatureUnit)}
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    feels {roundTemp(point.feelsLike, temperatureUnit)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap sm:justify-center">
                  <CloudRain className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                  {point.precipitationChance}%
                </div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap sm:justify-center">
                  <Wind className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                  {formatSpeed(point.windSpeed, windSpeedUnit)}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-3 grid gap-1.5">
          <div className="hidden grid-cols-[1fr_0.55fr_0.95fr_0.8fr_0.9fr_24px] justify-items-center px-3 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:grid sm:text-center">
            <span>Day</span>
            <span>Sky</span>
            <span>Low / High</span>
            <span>Rain</span>
            <span>Wind</span>
            <span />
          </div>
          {weekly.map((day, index) => {
            const formattedDay = formatDay(day.date);
            const isExpanded = expandedDate === day.date;
            const dayHourly = hourlyByDate.get(day.date) ?? [];
            const sampledHourly =
              dayHourly.length > 8
                ? dayHourly.filter((_, idx) => idx % 3 === 0)
                : dayHourly;

            return (
              <article
                className={`overflow-hidden rounded-xl transition ${
                  index % 2 === 0
                    ? 'bg-white/30 dark:bg-white/10'
                    : 'bg-white/40 dark:bg-white/15'
                }`}
                key={day.date}
              >
                <button
                  aria-expanded={isExpanded}
                  className="flex w-full flex-col gap-2 px-3.5 py-2.5 text-left transition hover:bg-white/25 dark:hover:bg-white/10 sm:grid sm:grid-cols-[1fr_0.55fr_0.95fr_0.8fr_0.9fr_24px] sm:items-center sm:text-center"
                  onClick={() => setExpandedDate(isExpanded ? null : day.date)}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-3 sm:block sm:text-center">
                    <div className="sm:flex sm:flex-col sm:items-center">
                      <p className="text-sm font-black text-slate-950 dark:text-white">
                        {dayLabel(formattedDay, index)}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {formattedDay}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 sm:hidden">
                      <span className="text-2xl" role="img" aria-label={day.condition.description}>
                        {day.condition.icon}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-500 transition-transform dark:text-slate-400 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </div>
                  <div className="hidden text-2xl sm:block" role="img" aria-label={day.condition.description}>
                    {day.condition.icon}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs sm:contents">
                    <p className="text-sm font-black text-slate-950 dark:text-white whitespace-nowrap sm:justify-center">
                      {roundTemp(day.min, temperatureUnit)} / {roundTemp(day.max, temperatureUnit)}
                    </p>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap sm:justify-center">
                      <CloudRain className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                      {day.precipitationSum.toFixed(1)} mm
                    </div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap sm:justify-center">
                      <Wind className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                      {formatSpeed(day.maxWindSpeed, windSpeedUnit)}
                    </div>
                  </div>
                  <ChevronDown
                    className={`hidden h-4 w-4 justify-self-center text-slate-500 transition-transform dark:text-slate-400 sm:block ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isExpanded && (
                  <div className="border-t border-white/20 px-3.5 py-3 dark:border-white/10">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-200">
                      <span className="inline-flex items-center gap-1.5">
                        <Sunrise className="h-3.5 w-3.5 text-amber-500" />
                        <strong className="font-semibold">Sunrise:</strong>
                        {formatTime(day.sunrise, { timeZone: timezone, mode: timeMode })}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Sunset className="h-3.5 w-3.5 text-orange-500" />
                        <strong className="font-semibold">Sunset:</strong>
                        {formatTime(day.sunset, { timeZone: timezone, mode: timeMode })}
                      </span>
                      {day.uvIndexMax != null && (
                        <span className="inline-flex items-center gap-1.5">
                          <Sun className="h-3.5 w-3.5 text-amber-500" />
                          <strong className="font-semibold">Peak UV:</strong>
                          {formatUvIndex(day.uvIndexMax)} ({getUvLevel(day.uvIndexMax).label})
                        </span>
                      )}
                    </div>

                    {sampledHourly.length > 0 && (
                      <div className="mt-2.5 grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                        {sampledHourly.map((slot) => (
                          <div
                            className="flex flex-col items-center rounded-lg bg-white/35 px-1.5 py-2 text-center dark:bg-white/10"
                            key={slot.time}
                          >
                            <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                              {formatHour(slot.time, { timeZone: timezone, mode: timeMode })}
                            </span>
                            <span className="my-0.5 text-lg" role="img" aria-label={slot.condition.description}>
                              {slot.condition.icon}
                            </span>
                            <span className="text-xs font-black text-slate-950 dark:text-white">
                              {roundTemp(slot.temperature, temperatureUnit)}
                            </span>
                            <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                              {slot.precipitationChance}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
});
