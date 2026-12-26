import { useFavoriteStore } from "../../store/favoriteStore";
import { filterSongs, useGameStore } from "../../store/gameStore";
import { useLibraryStore } from "../../store/libraryStore";

export function SongFilterTabs() {
  const songs = useLibraryStore((state) => state.songs);
  const favoriteIds = useFavoriteStore((state) => state.songIds);
  const { isLoading, songFilter, setSongFilter } = useGameStore();

  const tabs = [
    { filter: "all", label: "전체" },
    { filter: "favorites", label: "★ 즐겨찾기" },
  ] as const;

  return (
    <div className="filter-tabs" role="group" aria-label="곡 필터">
      {tabs.map(({ filter, label }) => (
        <button
          key={filter}
          type="button"
          aria-pressed={filter === songFilter}
          disabled={isLoading}
          onClick={() => setSongFilter(filter)}
        >
          {label} <span>{filterSongs(songs, filter, favoriteIds).length}</span>
        </button>
      ))}
    </div>
  );
}
