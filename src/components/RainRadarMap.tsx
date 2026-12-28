import { Cloud, CloudRain, Radio, Thermometer, Wind } from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import type { Coordinates } from '../types/weather';
import type { TemperatureUnit, WindSpeedUnit } from '../utils/format';

interface RainRadarMapProps {
  coordinates: Coordinates;
  locationName: string;
  temperatureUnit?: TemperatureUnit;
  windSpeedUnit?: WindSpeedUnit;
}

type RadarOverlay = 'radar' | 'rain' | 'wind' | 'clouds' | 'temp';

const OVERLAY_OPTIONS: Array<{ id: RadarOverlay; label: string; icon: typeof Radio }> = [
  { id: 'radar', label: 'Radar', icon: Radio },
  { id: 'rain', label: 'Rain', icon: CloudRain },
  { id: 'wind', label: 'Wind', icon: Wind },
  { id: 'clouds', label: 'Clouds', icon: Cloud },
  { id: 'temp', label: 'Temp', icon: Thermometer },
];

const getWindyWindUnit = (unit: WindSpeedUnit) => {
  if (unit === 'kmh') return 'km/h';
  if (unit === 'mph') return 'mph';
  return 'm/s';
};

export const RainRadarMap = memo(function RainRadarMap({
  coordinates,
  locationName,
  temperatureUnit = 'c',
  windSpeedUnit = 'ms',
}: RainRadarMapProps) {
  const [overlay, setOverlay] = useState<RadarOverlay>('radar');

  const embedUrl = useMemo(() => {
    const lat = coordinates.lat.toFixed(3);
    const lon = coordinates.lon.toFixed(3);
    const params = new URLSearchParams({
      lat,
      lon,
      detailLat: lat,
      detailLon: lon,
      zoom: '7',
      level: 'surface',
      overlay,
      product: overlay === 'radar' ? 'radar' : 'ecmwf',
      menu: '',
      message: 'true',
      marker: 'true',
      calendar: 'now',
      pressure: '',
      type: 'map',
      location: 'coordinates',
      detail: '',
      metricWind: getWindyWindUnit(windSpeedUnit),
      metricTemp: temperatureUnit === 'f' ? '°F' : '°C',
      radarRange: '-1',
    });

    return `https://embed.windy.com/embed2.html?${params.toString()}`;
  }, [coordinates.lat, coordinates.lon, overlay, temperatureUnit, windSpeedUnit]);

  return (
    <section className="glass-card overflow-hidden p-4 sm:p-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
            Live Weather Map
          </p>
          <h2 className="mt-0.5 text-base font-bold text-slate-950 dark:text-white sm:text-lg">
            Rain Radar Map
          </h2>
        </div>

        <div
          aria-label="Radar map layer"
          className="inline-flex w-fit rounded-full bg-white/25 p-0.5 dark:bg-white/10"
          role="tablist"
        >
          {OVERLAY_OPTIONS.map(({ id, label, icon: Icon }) => (
            <button
              aria-selected={overlay === id}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition ${
                overlay === id
                  ? 'bg-slate-950 text-white shadow dark:bg-sky-400 dark:text-slate-950'
                  : 'text-slate-700 hover:bg-white/30 dark:text-slate-300 dark:hover:bg-white/10'
              }`}
              key={id}
              onClick={() => setOverlay(id)}
              role="tab"
              type="button"
            >
              <Icon className="h-3 w-3" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-56 w-full overflow-hidden rounded-2xl border border-white/25 bg-slate-900/20 dark:border-white/10 sm:h-64">
        <iframe
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          src={embedUrl}
          title={`Live ${overlay} radar map for ${locationName}`}
        />
      </div>
    </section>
  );
});
