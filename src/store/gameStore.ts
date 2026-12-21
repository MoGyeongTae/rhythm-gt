import { create } from "zustand";
import { DIFFICULTIES, SONGS } from "../charts/catalog";
import type { Difficulty } from "../charts/types";
import type { SessionResult, SessionStats } from "../game/engine/engine";

type GameState = {
  screen: "select" | "play" | "result";
  songIndex: number;
  difficulty: Difficulty;
  isLoading: boolean;
  isPaused: boolean;
  error: string | null;
  stats: SessionStats;
  result: (SessionResult & { isNewRecord: boolean }) | null;
  selectSong: (index: number) => void;
  selectDifficulty: (difficulty: Difficulty) => void;
};

export const EMPTY_STATS: SessionStats = {
  score: 0,
  accuracy: 100,
  combo: 0,
  maxCombo: 0,
  counts: { perfect: 0, good: 0, bad: 0, miss: 0 },
};

/** 화면 상태. 프레임마다 바뀌는 값(곡 시각, 노트)은 컨트롤러와 세션이 갖고 있다. */
export const useGameStore = create<GameState>((set, get) => ({
  screen: "select",
  songIndex: 0,
  difficulty: DIFFICULTIES[0],
  isLoading: false,
  isPaused: false,
  error: null,
  stats: EMPTY_STATS,
  result: null,
  selectSong: (index) => {
    if (get().isLoading) return;
    set({ songIndex: (index + SONGS.length) % SONGS.length, error: null });
  },
  selectDifficulty: (difficulty) => {
    if (get().isLoading) return;
    set({ difficulty, error: null });
  },
}));
