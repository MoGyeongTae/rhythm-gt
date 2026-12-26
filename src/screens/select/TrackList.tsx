import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import type { Song } from "../../charts/types";
import type { Rank } from "../../game/engine/scoring";
import { useFavoriteStore } from "../../store/favoriteStore";
import { useGameStore, useSelection, useVisibleSongs } from "../../store/gameStore";
import { getBestRank, useRecordStore } from "../../store/recordStore";
import { formatIndex, formatTime } from "../../utils/format";
import { revealInside } from "../../utils/scroll";
import { showSongs, toggleFavorite } from "./favoriteActions";

/** 누르고 있어서 되풀이되는 Enter가 버튼을 거듭 누르지 않게 한다. */
const ignoreRepeat = (event: KeyboardEvent) => {
  if (event.repeat) event.preventDefault();
};

/** 고른 줄이 보이게 하고 그 줄을 돌려준다. */
function revealSelected(list: HTMLElement) {
  const selected = list.querySelector<HTMLElement>('[aria-current="true"]');
  if (selected) revealInside(list, selected);
  return selected;
}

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

/** 곡의 모든 난이도 가운데 가장 높은 랭크. 고른 난이도의 기록은 왼쪽 BEST에 보인다. */
function TrackRank({ rank }: { rank: Rank | null }) {
  return (
    <span className="track-rank">
      {rank && <span className="sr-only">최고 랭크 </span>}
      {rank}
    </span>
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
  const records = useRecordStore((state) => state.records);
  const { isLoading, songFilter, selectSong } = useGameStore();
  const listRef = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const selected = list && revealSelected(list);
    if (!selected) return;
    // 별표를 누른 뒤 방향키로 다른 곡을 고르면, Enter가 지나온 별표를 누르지 않고 곡을 시작하게 한다.
    const star = document.activeElement?.closest(".track-star");
    if (star && list.contains(star) && star.parentElement !== selected.parentElement) {
      selected.focus({ preventScroll: true });
    }
  }, [songs, song]);

  const isEmpty = songs.length === 0;
  // 아래에 등록 결과가 나타나 목록이 짧아져도 고른 줄이 가려지지 않게 한다.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(() => revealSelected(list));
    observer.observe(list);
    return () => observer.disconnect();
  }, [isEmpty]);

  if (isEmpty && songFilter === "favorites") return <EmptyFavorites />;
  if (isEmpty) return <p>곡이 없습니다.</p>;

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
            <span className="track-index">{formatIndex(index)}</span>
            <span className="track-name">
              <span className="track-title">{item.title}</span>
              {item.imported && <span className="track-tag">OSZ</span>}
            </span>
            <TrackRank rank={getBestRank(records, item)} />
            <span>
              {Math.round(item.bpm)}
              <span className="sr-only"> BPM</span>
            </span>
            <span>{formatTime(item.durationSec)}</span>
          </button>
          <FavoriteButton song={item} isFavorite={favoriteIds.includes(item.id)} disabled={isLoading} />
        </li>
      ))}
    </ol>
  );
}
