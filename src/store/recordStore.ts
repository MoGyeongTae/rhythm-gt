import { create } from "zustand";
import type { Difficulty, Song } from "../charts/types";
import type { SessionResult } from "../game/engine";
import { readJson, writeJson } from "./storage";

const STORAGE_KEY = "rhythm-gt:records:v1";

export type BestRecord = {
  score: number;
  accuracy: number;
  maxCombo: number;
  fullCombo: boolean;
};

type Records = Record<string, BestRecord>;

type RecordState = {
  records: Records;
  /** 항목별 최고치를 합쳐 저장하고, 점수가 갱신됐으면 true를 돌려준다. */
  submit: (song: Song, difficulty: Difficulty, result: SessionResult) => boolean;
};

/**
 * 채보가 바뀌면 점수를 비교할 수 없으므로 버전마다 따로 저장하고, 이전 버전의 기록은 지우지 않고 남겨 둔다.
 * 버전을 구분하기 전에 저장한 기록이 버전 1이다.
 */
export function recordKey({ id, difficulties }: Song, difficulty: Difficulty) {
  const { version } = difficulties[difficulty];
  return version === 1 ? `${id}:${difficulty}` : `${id}:${difficulty}:v${version}`;
}

function isRecord(value: unknown): value is BestRecord {
  if (typeof value !== "object" || value === null) return false;
  const { score, accuracy, maxCombo, fullCombo } = value as Partial<BestRecord>;
  return (
    Number.isFinite(score) &&
    Number.isFinite(accuracy) &&
    Number.isFinite(maxCombo) &&
    typeof fullCombo === "boolean"
  );
}

function loadRecords(): Records {
  const stored = readJson(STORAGE_KEY);
  if (typeof stored !== "object" || stored === null) return {};
  return Object.fromEntries(
    Object.entries(stored).filter((entry): entry is [string, BestRecord] => isRecord(entry[1])),
  );
}

export const useRecordStore = create<RecordState>((set, get) => ({
  records: loadRecords(),
  submit: (song, difficulty, result) => {
    const key = recordKey(song, difficulty);
    const previous = get().records[key];
    const records: Records = {
      ...get().records,
      [key]: {
        score: Math.max(previous?.score ?? 0, result.score),
        accuracy: Math.max(previous?.accuracy ?? 0, result.accuracy),
        maxCombo: Math.max(previous?.maxCombo ?? 0, result.maxCombo),
        fullCombo: (previous?.fullCombo ?? false) || result.fullCombo,
      },
    };
    set({ records });
    writeJson(STORAGE_KEY, records);
    return result.score > (previous?.score ?? 0);
  },
}));
