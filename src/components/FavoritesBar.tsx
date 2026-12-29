import { ArrowLeftRight, Star, X } from 'lucide-react';
import type { FavoriteEntry, WeatherBundle } from '../types/weather';
import { roundTemp, type TemperatureUnit } from '../utils/format';

interface FavoritesBarProps {
  favorites: FavoriteEntry[];
  previews?: Record<string, WeatherBundle>;
  temperatureUnit?: TemperatureUnit;
  onSelect: (entry: FavoriteEntry) => void;
  onRemove: (id: string) => void;
  onCompare?: () => void;
}

export function FavoritesBar({
  favorites,
  previews = {},
  temperatureUnit = 'c',
  onSelect,
  onRemove,
  onCompare,
}: FavoritesBarProps) {
  if (favorites.length === 0) {
    return null;
  }

  return (
    <div className="mt-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-600 dark:text-slate-300">
            Favorites
          </p>
        </div>
        {favorites.length >= 2 && onCompare && (
          <button
            className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/35 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 transition hover:bg-white/55 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
            onClick={onCompare}
            type="button"
          >
            <ArrowLeftRight className="h-3 w-3" />
            Compare ({favorites.length})
          </button>
        )}
      </div>
      <div className="scrollbar-hide flex gap-1.5 overflow-x-auto pb-1">
        {favorites.map((favorite) => {
          const preview = previews[favorite.id]?.current;

          return (
            <div
              key={favorite.id}
              className="group flex flex-shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/30 px-2.5 py-1 transition hover:bg-white/50 dark:border-white/10 dark:bg-white/10 dark:hover:bg-white/15"
            >
              <button
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white"
                onClick={() => onSelect(favorite)}
                type="button"
              >
                <span>{favorite.name}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {favorite.country}
                </span>
                {preview && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/40 px-1.5 py-0.5 text-[11px] font-bold text-slate-900 dark:bg-white/10 dark:text-white">
                    <span aria-hidden="true">{preview.condition.icon}</span>
                    {roundTemp(preview.temperature, temperatureUnit)}
                  </span>
                )}
              </button>
              <button
                aria-label={`Remove ${favorite.name} from favorites`}
                className="rounded-full p-0.5 text-slate-400 opacity-0 transition hover:bg-white/30 hover:text-slate-600 group-hover:opacity-100 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-slate-300"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(favorite.id);
                }}
                title={`Remove ${favorite.name} from favorites`}
                type="button"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
