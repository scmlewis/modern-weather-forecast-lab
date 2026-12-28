import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { memo, useMemo, useState } from 'react';
import { CloudRain, Sun, Thermometer, Wind } from 'lucide-react';
import type { ForecastPoint } from '../types/weather';
import {
  convertSpeed,
  convertTemp,
  formatHour,
  getWindSpeedLabel,
  type TemperatureUnit,
  type TimeMode,
  type WindSpeedUnit,
} from '../utils/format';

interface HourlyChartProps {
  hourly: ForecastPoint[];
  temperatureUnit?: TemperatureUnit;
  timeMode?: TimeMode;
  windSpeedUnit?: WindSpeedUnit;
  timezone?: string;
}

type ChartMetric = 'temp' | 'rain' | 'wind' | 'uv';

const METRIC_OPTIONS: Array<{ id: ChartMetric; label: string; title: string; icon: typeof Thermometer }> = [
  { id: 'temp', label: 'Temp', title: 'Hourly Temperature', icon: Thermometer },
  { id: 'rain', label: 'Rain', title: 'Hourly Precipitation', icon: CloudRain },
  { id: 'wind', label: 'Wind', title: 'Hourly Wind', icon: Wind },
  { id: 'uv', label: 'UV', title: 'Hourly UV Index', icon: Sun },
];

export const HourlyChart = memo(function HourlyChart({
  hourly,
  temperatureUnit = 'c',
  timeMode = 'location',
  windSpeedUnit = 'ms',
  timezone,
}: HourlyChartProps) {
  const [metric, setMetric] = useState<ChartMetric>('temp');
  const hoursToShow = hourly.length;
  const speedLabel = getWindSpeedLabel(windSpeedUnit);
  const activeOption = METRIC_OPTIONS.find((item) => item.id === metric) ?? METRIC_OPTIONS[0];

  const chartData = useMemo(
    () =>
      hourly.map((point) => ({
        time: formatHour(point.time, { timeZone: timezone, mode: timeMode }),
        temp: Math.round(convertTemp(point.temperature, temperatureUnit)),
        feels: Math.round(convertTemp(point.feelsLike, temperatureUnit)),
        rainChance: Math.round(point.precipitationChance),
        rainMm: Number(point.precipitation.toFixed(1)),
        wind: Number(convertSpeed(point.windSpeed, windSpeedUnit).toFixed(1)),
        gusts: Number(convertSpeed(point.windGusts, windSpeedUnit).toFixed(1)),
        uv: point.uvIndex != null ? Number(point.uvIndex.toFixed(1)) : 0,
      })),
    [hourly, temperatureUnit, timeMode, windSpeedUnit, timezone],
  );

  const tooltipStyle = {
    border: '1px solid rgba(255,255,255,0.2)',
    borderRadius: 16,
    background: 'rgba(15, 23, 42, 0.78)',
    boxShadow: '0 12px 30px rgba(15, 23, 42, 0.35)',
    color: '#fff',
  };

  return (
    <section className="glass-card p-4 sm:p-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-bold text-slate-950 dark:text-white sm:text-lg">
            {activeOption.title}
          </h2>
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Next {hoursToShow} hrs
          </span>
        </div>
        <div className="inline-flex w-fit rounded-full bg-white/25 p-0.5 dark:bg-white/10" role="tablist" aria-label="Hourly chart metric">
          {METRIC_OPTIONS.map(({ id, label, icon: Icon }) => (
            <button
              aria-selected={metric === id}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition ${
                metric === id
                  ? 'bg-slate-950 text-white shadow dark:bg-sky-400 dark:text-slate-950'
                  : 'text-slate-700 hover:bg-white/30 dark:text-slate-300 dark:hover:bg-white/10'
              }`}
              key={id}
              onClick={() => setMetric(id)}
              role="tab"
              type="button"
            >
              <Icon className="h-3 w-3" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-48 w-full text-slate-700 dark:text-slate-300 sm:h-56">
        <ResponsiveContainer height="100%" width="100%">
          <AreaChart data={chartData} margin={{ left: -16, right: 10, top: 10 }}>
            <defs>
              <linearGradient id="temperatureGradient" x1="0" x2="0" y1="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.7} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="rainGradient" x1="0" x2="0" y1="0" y2="1">
                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.65} />
                <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="windGradient" x1="0" x2="0" y1="0" y2="1">
                <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.65} />
                <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="uvGradient" x1="0" x2="0" y1="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.7} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148, 163, 184, 0.35)" strokeDasharray="4 4" />
            <XAxis
              dataKey="time"
              tick={{ fill: 'currentColor', fontSize: 12 }}
              tickLine={false}
              interval={2}
            />
            {metric === 'temp' && (
              <>
                <YAxis
                  tick={{ fill: 'currentColor', fontSize: 12 }}
                  tickLine={false}
                  unit={`°${temperatureUnit.toUpperCase()}`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    `${value}\u00b0${temperatureUnit.toUpperCase()}`,
                    name,
                  ]}
                />
                <Area
                  dataKey="temp"
                  fill="url(#temperatureGradient)"
                  name="Temperature"
                  stroke="#0284c7"
                  strokeWidth={3}
                  type="monotone"
                />
                <Area
                  dataKey="feels"
                  fill="transparent"
                  name="Feels Like"
                  stroke="#f59e0b"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  type="monotone"
                />
              </>
            )}

            {metric === 'rain' && (
              <>
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: 'currentColor', fontSize: 12 }}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    name === 'Rain Chance' ? `${value}%` : `${value} mm`,
                    name,
                  ]}
                />
                <Area
                  dataKey="rainChance"
                  fill="url(#rainGradient)"
                  name="Rain Chance"
                  stroke="#2563eb"
                  strokeWidth={3}
                  type="monotone"
                />
                <Area
                  dataKey="rainMm"
                  fill="transparent"
                  name="Volume"
                  stroke="#06b6d4"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  type="monotone"
                />
              </>
            )}

            {metric === 'wind' && (
              <>
                <YAxis
                  tick={{ fill: 'currentColor', fontSize: 12 }}
                  tickLine={false}
                  unit={` ${speedLabel}`}
                  width={60}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [`${value} ${speedLabel}`, name]}
                />
                <Area
                  dataKey="wind"
                  fill="url(#windGradient)"
                  name="Wind Speed"
                  stroke="#0d9488"
                  strokeWidth={3}
                  type="monotone"
                />
                <Area
                  dataKey="gusts"
                  fill="transparent"
                  name="Gusts"
                  stroke="#6366f1"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  type="monotone"
                />
              </>
            )}

            {metric === 'uv' && (
              <>
                <YAxis
                  domain={[0, 12]}
                  tick={{ fill: 'currentColor', fontSize: 12 }}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [`${value}`, name]}
                />
                <Area
                  dataKey="uv"
                  fill="url(#uvGradient)"
                  name="UV Index"
                  stroke="#d97706"
                  strokeWidth={3}
                  type="monotone"
                />
              </>
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
});
