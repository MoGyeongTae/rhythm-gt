import type { Difficulty, Song } from "./types";

export const DIFFICULTIES: readonly Difficulty[] = ["NORMAL", "HARD"];

/** data/의 JSON을 파일 이름 순서로 모두 읽는다. 곡을 추가하려면 JSON 파일만 넣으면 된다. */
const files = import.meta.glob<Song>("./data/*.json", { eager: true, import: "default" });

export const SONGS: readonly Song[] = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, song]) => song);
