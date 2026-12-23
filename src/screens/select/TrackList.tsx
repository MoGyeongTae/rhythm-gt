import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import type { Song } from "../../charts/types";
import { useFavoriteStore } from "../../store/favoriteStore";
import { useGameStore, useSelection, useVisibleSongs } from "../../store/gameStore";
import { formatIndex, formatTime } from "../../utils/format";
import { revealInside } from "../../utils/scroll";
import { showSongs, toggleFavorite } from "./favoriteActions";

/** 누르고 있어서 되풀이되는 Enter가 버튼을 거듭 누르지 않게 한다. */
const ignoreRepeat = (event: KeyboardEvent) => {
  if (event.repeat) event.preventDefault();
};

type FavoriteButtonProps = { song: Song; isFavorite: boolean; disabled: boolean };

/** 줄 버튼 안에 넣을 수 없으므로 형제로 두고 줄의 오른쪽 끝에 겹친다. */
function FavoriteButton({ song, isFavorite, disabled }: FavoriteButtonProps) {
  return (
    <button
      type="button"
      className="track-star"
      data-own-enter
      aria-pressed={isFavorite}
      aria-label={`즐겨찾기: ${song.title}`}
      disabled={disabled}
      onKeyDown={ignoreRepeat}
      onClick={() => toggleFavorite(song.id)}
    >
      {isFavorite ? "★" : "☆"}
    </button>
  );
}

function EmptyFavorites() {
  return (
    <div className="tracks-empty">
      <strong>즐겨찾기한 곡이 없습니다</strong>
      <p>목록의 ☆ 버튼이나 F 키로 자주 치는 곡을 추가하세요</p>
      <button
        type="button"
        className="head-button"
        data-own-enter
        onKeyDown={ignoreRepeat}
        onClick={() => showSongs("all")}
      >
        전체 곡 보기
      </button>
    </div>
  );
}

export function TrackList() {
  const songs = useVisibleSongs();
  const favoriteIds = useFavoriteStore((state) => state.songIds);
  const { song } = useSelection();
  const { isLoading, previewSongId, songFilter, selectSong } = useGameStore();
  const listRef = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const selected = list?.querySelector('[aria-current="true"]');
    if (!list || !selected) return;
    revealInside(list, selected);
    // 별표를 누른 뒤 방향키로 다른 곡을 고르면, Enter가 지나온 별표를 누르지 않고 곡을 시작하게 한다.
    const star = document.activeElement?.closest(".track-star");
    if (star && list.contains(star) && star.parentElement !== selected.parentElement) {
      (selected as HTMLElement).focus({ preventScroll: true });
    }
  }, [songs, song]);

  if (songs.length === 0 && songFilter === "favorites") return <EmptyFavorites />;
  if (songs.length === 0) return <p>곡이 없습니다.</p>;

  return (
    <ol ref={listRef} className="tracks">
      {songs.map((item, index) => (
        <li key={item.id} className="track-row">
          <button
            type="button"
            className="track"
            aria-current={item === song}
            disabled={isLoading}
            onClick={() => selectSong(item.id)}
          >
            <span className="track-index">
              {formatIndex(index)}
              {item === song && item.id === previewSongId && (
                <span className="equalizer" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </span>
            <span className="track-name">
              <span className="track-title">{item.title}</span>
              {item.imported && <span className="track-tag">OSZ</span>}
            </span>
            <span>{Math.round(item.bpm)} BPM</span>
            <span>{formatTime(item.durationSec)}</span>
          </button>
          <FavoriteButton song={item} isFavorite={favoriteIds.includes(item.id)} disabled={isLoading} />
        </li>
      ))}
    </ol>
  );
}
