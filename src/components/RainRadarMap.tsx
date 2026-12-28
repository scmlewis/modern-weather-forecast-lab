import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Pause, Play, Radio } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { Coordinates } from '../types/weather';

interface RainRadarMapProps {
  coordinates: Coordinates;
  locationName: string;
  isDark: boolean;
}

interface RadarFrame {
  time: number;
  path: string;
  isForecast: boolean;
}

interface RainViewerResponse {
  host: string;
  radar?: {
    past?: Array<{ time: number; path: string }>;
    nowcast?: Array<{ time: number; path: string }>;
  };
}

const LIGHT_TILES = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const TILE_ATTRIBUTION = '&copy; OpenStreetMap &copy; CARTO | Radar &copy; RainViewer';

const frameTimeFormatter = new Intl.DateTimeFormat('en', {
  hour: 'numeric',
  minute: '2-digit',
});

export const RainRadarMap = memo(function RainRadarMap({
  coordinates,
  locationName,
  isDark,
}: RainRadarMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  const [host, setHost] = useState<string>('');
  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [frameIndex, setFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [radarError, setRadarError] = useState(false);

  // Fetch RainViewer frames
  useEffect(() => {
    const controller = new AbortController();

    const loadFrames = async () => {
      try {
        const res = await fetch('https://api.rainviewer.com/public/weather-maps.json', {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error('Failed to load radar frames');
        }
        const data = (await res.json()) as RainViewerResponse;
        const past = (data.radar?.past ?? []).map((item) => ({
          ...item,
          isForecast: false,
        }));
        const nowcast = (data.radar?.nowcast ?? []).map((item) => ({
          ...item,
          isForecast: true,
        }));
        const combined = [...past, ...nowcast];
        if (!controller.signal.aborted && combined.length > 0) {
          setHost(data.host);
          setFrames(combined);
          setFrameIndex(Math.max(0, past.length - 1));
          setRadarError(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setRadarError(true);
        }
      }
    };

    void loadFrames();
    return () => controller.abort();
  }, []);

  // Initialize Leaflet map once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) {
      return;
    }

    const map = L.map(container, {
      center: [coordinates.lat, coordinates.lon],
      zoom: 7,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    baseLayerRef.current = L.tileLayer(isDark ? DARK_TILES : LIGHT_TILES, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: 18,
    }).addTo(map);

    markerRef.current = L.circleMarker([coordinates.lat, coordinates.lon], {
      radius: 6,
      fillColor: '#0284c7',
      color: '#ffffff',
      weight: 2,
      fillOpacity: 1,
    })
      .bindTooltip(locationName, { direction: 'top', offset: [0, -6] })
      .addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      radarLayerRef.current = null;
      markerRef.current = null;
    };
    // Map is intentionally initialized once; coordinates/theme/name are synced in dedicated effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update map center & marker when coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.setView([coordinates.lat, coordinates.lon], map.getZoom(), { animate: true });
    markerRef.current?.setLatLng([coordinates.lat, coordinates.lon]);
    markerRef.current?.setTooltipContent(locationName);
  }, [coordinates.lat, coordinates.lon, locationName]);

  // Swap basemap tiles on dark mode toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    baseLayerRef.current?.setUrl(isDark ? DARK_TILES : LIGHT_TILES);
  }, [isDark]);

  // Update radar overlay tile layer when active frame changes
  const activeFrame = frames[frameIndex];
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !host || !activeFrame) return;

    const tileUrl = `${host}${activeFrame.path}/256/{z}/{x}/{y}/2/1_1.png`;
    if (radarLayerRef.current) {
      radarLayerRef.current.setUrl(tileUrl);
    } else {
      radarLayerRef.current = L.tileLayer(tileUrl, {
        opacity: 0.65,
        maxNativeZoom: 7,
        maxZoom: 18,
        zIndex: 10,
      }).addTo(map);
    }
  }, [host, activeFrame]);

  // Animate radar frames when playing (paused when tab hidden)
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) {
      return;
    }

    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setFrameIndex((prev) => (prev + 1) % frames.length);
      }
    }, 650);

    return () => window.clearInterval(id);
  }, [isPlaying, frames.length]);

  const frameLabel = useMemo(() => {
    if (!activeFrame) return '';
    const formatted = frameTimeFormatter.format(new Date(activeFrame.time * 1000));
    return activeFrame.isForecast ? `${formatted} (Forecast)` : formatted;
  }, [activeFrame]);

  return (
    <section className="glass-card overflow-hidden p-4 sm:p-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-300">
            Live Precipitation
          </p>
          <h2 className="mt-0.5 text-base font-bold text-slate-950 dark:text-white sm:text-lg">
            Rain Radar Map
          </h2>
        </div>

        {frames.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              aria-label={isPlaying ? 'Pause radar animation' : 'Play radar animation'}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300"
              onClick={() => setIsPlaying((prev) => !prev)}
              type="button"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <input
              aria-label="Radar timeline"
              className="h-1.5 w-28 cursor-pointer accent-sky-500 sm:w-36"
              max={frames.length - 1}
              min={0}
              onChange={(event) => {
                setIsPlaying(false);
                setFrameIndex(Number(event.target.value));
              }}
              type="range"
              value={frameIndex}
            />
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Radio className="h-3 w-3 text-sky-500" />
              {frameLabel}
            </span>
          </div>
        ) : (
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {radarError ? 'Radar overlay unavailable' : 'Loading radar...'}
          </span>
        )}
      </div>

      <div
        className="relative z-0 h-56 w-full overflow-hidden rounded-2xl border border-white/25 dark:border-white/10 sm:h-64"
        ref={containerRef}
      />
    </section>
  );
});
