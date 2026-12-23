import { useMemo } from "react";
import { create } from "zustand";
import type { Chart, Song } from "../charts/types";
import type { SessionResult, SessionStats } from "../game/engine/engine";
import { useFavoriteStore } from "./favoriteStore";
import { useLibraryStore } from "./libraryStore";

/** 시작할 때 확정한 곡과 채보. 목록이 바뀌거나 곡이 삭제돼도 그 판이 끝날 때까지 그대로다. */
export type Round = { song: Song; chart: Chart };

export type SongFilter = "all" | "favorites";

type GameState = {
  screen: "select" | "play" | "result";
  /** 고른 곡과 채보. 목록에 없을 수 있으므로 화면에서는 useSelection으로 읽는다. */
  songId: string | null;
  chartId: string | null;
  /** 곡 목록의 탭. 플레이하고 돌아와도 그대로다. */
  songFilter: SongFilter;
  round: Round | null;
  isLoading: boolean;
  /** 곡 시각이 멈춰 있다. 재개 카운트다운 동안에도 true다. */
  isPaused: boolean;
  /** 재개 카운트다운 중. isPaused일 때만 true가 된다. */
  isResuming: boolean;
  error: string | null;
  /** 미리듣기 소리가 나고 있는 곡 */
  previewSongId: string | null;
  stats: SessionStats;
  result: (SessionResult & { isNewRecord: boolean }) | null;
  selectSong: (songId: string) => void;
  selectChart: (chartId: string) => void;
  /** 고른 곡이 새 탭에 없으면 그 탭의 첫 곡을 고른다. */
  setSongFilter: (filter: SongFilter) => void;
  /** 즐겨찾기 탭에서 고른 곡을 해제하면 이웃한 곡으로 옮긴다. */
  toggleFavorite: (songId: string) => void;
  /** 지금 탭의 목록에서 delta만큼 옮긴다. 양 끝은 이어진다. */
  moveSong: (delta: number) => void;
  /** 지금 곡의 채보 안에서 delta만큼 옮긴다. 양 끝에서 멈춘다. */
  moveChart: (delta: number) => void;
};

export const EMPTY_STATS: SessionStats = {
  score: 0,
  accuracy: 100,
  combo: 0,
  maxCombo: 0,
  counts: { perfect: 0, good: 0, bad: 0, miss: 0 },
};

export function filterSongs(
  songs: readonly Song[],
  filter: SongFilter,
  favoriteIds: readonly string[],
): readonly Song[] {
  return filter === "all" ? songs : songs.filter(({ id }) => favoriteIds.includes(id));
}

/** 곡이 목록에서 빠질 때 대신 고를 곡. 다음 곡이고, 마지막 곡이면 앞 곡이다. */
export function getNeighbor(songs: readonly Song[], songId: string): Song | null {
  const index = songs.findIndex(({ id }) => id === songId);
  if (index === -1) return null;
  return songs[index + 1] ?? songs[index - 1] ?? null;
}

/** 고른 id를 지금 탭의 목록에서 찾는다. 없는 곡은 첫 곡, 없는 채보는 그 곡의 첫 채보로 본다. */
function resolveSelection(
  songs: readonly Song[],
  songId: string | null,
  chartId: string | null,
): { song: Song | null; chart: Chart | null } {
  const song = songs.find(({ id }) => id === songId) ?? songs.at(0) ?? null;
  const chart = song?.charts.find(({ id }) => id === chartId) ?? song?.charts.at(0) ?? null;
  return { song, chart };
}

/** 화면 상태. 프레임마다 바뀌는 값(곡 시각, 노트)은 컨트롤러와 세션이 갖고 있다. */
export const useGameStore = create<GameState>((set, get) => {
  const { song, chart } = resolveSelection(useLibraryStore.getState().songs, null, null);
  return {
    screen: "select",
    songId: song?.id ?? null,
    chartId: chart?.id ?? null,
    songFilter: "all",
    round: null,
    isLoading: false,
    isPaused: false,
    isResuming: false,
    error: null,
    previewSongId: null,
    stats: EMPTY_STATS,
    result: null,
    selectSong: (songId) => {
      if (get().isLoading) return;
      const current = getSelection().chart?.id ?? get().chartId;
      const { chart } = resolveSelection(useLibraryStore.getState().songs, songId, current);
      set({ songId, chartId: chart?.id ?? current, error: null });
    },
    selectChart: (chartId) => {
      if (get().isLoading) return;
      set({ songId: getSelection().song?.id ?? null, chartId, error: null });
    },
    setSongFilter: (songFilter) => {
      if (get().isLoading) return;
      set({ songFilter, error: null });
      // 빈 탭에서는 원래 곡을 기억해 두었다가 전체 탭으로 돌아오면 다시 고른다.
      const { song, chart } = getSelection();
      if (song) set({ songId: song.id, chartId: chart?.id ?? null });
    },
    toggleFavorite: (songId) => {
      if (get().isLoading) return;
      if (get().songFilter === "favorites" && getSelection().song?.id === songId) {
        const next = getNeighbor(getVisibleSongs(), songId);
        if (next) get().selectSong(next.id);
      }
      useFavoriteStore.getState().toggle(songId);
    },
    moveSong: (delta) => {
      const songs = getVisibleSongs();
      const { song } = getSelection();
      if (!song) return;
      get().selectSong(songs[(songs.indexOf(song) + delta + songs.length) % songs.length].id);
    },
    moveChart: (delta) => {
      const { song, chart } = getSelection();
      if (!song || !chart) return;
      const next = song.charts[song.charts.indexOf(chart) + delta];
      if (next) get().selectChart(next.id);
    },
  };
});

/** 지금 탭에 보이는 곡 */
export function getVisibleSongs() {
  const { songFilter } = useGameStore.getState();
  return filterSongs(useLibraryStore.getState().songs, songFilter, useFavoriteStore.getState().songIds);
}

export function useVisibleSongs() {
  const songs = useLibraryStore((state) => state.songs);
  const favoriteIds = useFavoriteStore((state) => state.songIds);
  const songFilter = useGameStore((state) => state.songFilter);
  return useMemo(() => filterSongs(songs, songFilter, favoriteIds), [songs, songFilter, favoriteIds]);
}

/** 보이는 곡이 없으면 고른 곡도 없다. 그래서 빈 즐겨찾기 탭에서는 시작과 미리듣기, 즐겨찾기가 모두 멈춘다. */
export function getSelection() {
  const { songId, chartId } = useGameStore.getState();
  return resolveSelection(getVisibleSongs(), songId, chartId);
}

export function useSelection() {
  const songs = useVisibleSongs();
  const songId = useGameStore((state) => state.songId);
  const chartId = useGameStore((state) => state.chartId);
  return resolveSelection(songs, songId, chartId);
}
