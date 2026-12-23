import { flushSync } from "react-dom";
import { useGameStore, type SongFilter } from "../../store/gameStore";

/** 고른 곡의 줄로 포커스를 옮긴다. 즐겨찾기가 비어 있으면 빈 화면의 버튼으로 옮긴다. */
export function focusSelectedTrack() {
  document
    .querySelector<HTMLElement>('.track[aria-current="true"], .tracks-empty button')
    ?.focus({ preventScroll: true });
}

/** 즐겨찾기 탭에서 해제하면 누른 줄이 사라지므로, 다시 그린 뒤 남은 곡으로 포커스를 옮긴다. */
export function toggleFavorite(songId: string) {
  const { isLoading, songFilter, toggleFavorite: toggle } = useGameStore.getState();
  if (isLoading) return;
  flushSync(() => toggle(songId));
  if (songFilter === "favorites") focusSelectedTrack();
}

/** 누른 버튼이 사라지는 곳에서 탭을 바꿀 때 쓴다. */
export function showSongs(filter: SongFilter) {
  flushSync(() => useGameStore.getState().setSongFilter(filter));
  focusSelectedTrack();
}
