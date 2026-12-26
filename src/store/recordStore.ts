import { create } from "zustand";
import type { Chart, Song } from "../charts/types";
import type { SessionResult } from "../game/engine/engine";
import { calcRank, RANKS, type ClearMark, type Rank } from "../game/engine/scoring";
import { readJson, writeJson } from "../utils/storage";

const STORAGE_KEY = "rhythm-gt:records:v1";

export type BestRecord = {
  score: number;
  accuracy: number;
  maxCombo: number;
  /** 마크를 도입하기 전 형식과 맞추려고 남겨 둔 항목. 화면에는 mark를 쓴다. */
  fullCombo: boolean;
  mark: ClearMark | null;
};

/** mark를 읽기 전의 저장값 */
type StoredRecord = Omit<BestRecord, "mark"> & { mark?: unknown };

type Records = Record<string, BestRecord>;

type RecordState = {
  records: Records;
  /** 항목별 최고치를 합쳐 저장하고, 점수가 갱신됐으면 true를 돌려준다. */
  submit: (song: Song, chart: Chart, result: SessionResult) => boolean;
  /** 곡의 모든 채보와 버전의 기록을 지운다. */
  removeSong: (songId: string) => void;
};

/**
 * 채보가 바뀌면 점수를 비교할 수 없으므로 버전마다 따로 저장하고, 이전 버전의 기록은 지우지 않고 남겨 둔다.
 * 버전을 구분하기 전에 저장한 기록이 버전 1이다.
 */
export function recordKey(song: Song, { id, version }: Chart) {
  return version === 1 ? `${song.id}:${id}` : `${song.id}:${id}:v${version}`;
}

/** 최고 기록의 랭크. 마크가 있으면 함께 적는다. */
export function formatBestRank({ accuracy, mark }: BestRecord) {
  const rank = calcRank(accuracy, mark);
  return mark ? `${rank} · ${mark}` : rank;
}

/** 곡의 모든 난이도에서 가장 높은 랭크. 기록이 없으면 null. */
export function getBestRank(records: Records, song: Song): Rank | null {
  const ranks = song.charts.flatMap((chart) => {
    const best = records[recordKey(song, chart)];
    return best ? calcRank(best.accuracy, best.mark) : [];
  });
  return RANKS.find((rank) => ranks.includes(rank)) ?? null;
}

/** 마크가 없거나 잘못됐으면 마크 없음으로 본다. 다른 항목에서 추측하지 않는다. */
function parseMark(value: unknown): ClearMark | null {
  return value === "AP" || value === "FC" ? value : null;
}

function higherMark(a: ClearMark | null, b: ClearMark | null): ClearMark | null {
  if (a === "AP" || b === "AP") return "AP";
  return a ?? b;
}

function isRecord(value: unknown): value is StoredRecord {
  if (typeof value !== "object" || value === null) return false;
  const { score, accuracy, maxCombo, fullCombo } = value as Partial<StoredRecord>;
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
    Object.entries(stored)
      .filter((entry): entry is [string, StoredRecord] => isRecord(entry[1]))
      .map(([key, record]) => [key, { ...record, mark: parseMark(record.mark) }]),
  );
}

export const useRecordStore = create<RecordState>((set, get) => ({
  records: loadRecords(),
  submit: (song, chart, result) => {
    const key = recordKey(song, chart);
    const previous = get().records[key];
    const records: Records = {
      ...get().records,
      [key]: {
        score: Math.max(previous?.score ?? 0, result.score),
        accuracy: Math.max(previous?.accuracy ?? 0, result.accuracy),
        maxCombo: Math.max(previous?.maxCombo ?? 0, result.maxCombo),
        fullCombo: (previous?.fullCombo ?? false) || result.mark !== null,
        mark: higherMark(previous?.mark ?? null, result.mark),
      },
    };
    set({ records });
    writeJson(STORAGE_KEY, records);
    return result.score > (previous?.score ?? 0);
  },
  removeSong: (songId) => {
    // 다른 탭이 그사이 저장한 다른 곡의 기록을 되돌리지 않도록 저장된 값을 다시 읽어 합친다.
    const records = Object.fromEntries(
      Object.entries({ ...get().records, ...loadRecords() }).filter(([key]) => !key.startsWith(`${songId}:`)),
    );
    set({ records });
    writeJson(STORAGE_KEY, records);
  },
}));
