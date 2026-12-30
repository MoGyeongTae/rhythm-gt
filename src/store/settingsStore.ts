import { create } from "zustand";
import { parseLaneKeys, type LaneKeys } from "../game/engine/laneKeys";
import type { NoteThickness } from "../game/render/playfield";
import { readJson, writeJson } from "../utils/storage";

const STORAGE_KEY = "rhythm-gt:settings:v1";
/** 저장한 객체의 버전. 기본 볼륨이 80%이던 때의 저장값에는 없다. */
const STORED_VERSION = 2;
const OLD_DEFAULT_VOLUME = 80;

export const SPEED = { min: 1, max: 3, step: 0.25, initial: 2 } as const;
export const OFFSET = { min: -100, max: 100, step: 10, initial: 0 } as const;
/** 화면 위에서 판정선까지의 거리(화면 높이의 %) */
export const JUDGE_LINE = { min: 58, max: 80, step: 1, initial: 70 } as const;
export const VOLUME = { min: 0, max: 100, step: 5, initial: 50 } as const;
/** 플레이 배경 이미지를 덮는 어둡기(%). 최댓값이면 배경 이미지를 끈다. */
export const BACKGROUND_DIM = { min: 50, max: 100, step: 5, initial: 75 } as const;

/** 플레이 화면에서 레인을 놓는 가로 위치 */
export type LanePosition = "left" | "center" | "right";

type Range = { min: number; max: number; step: number; initial: number };

type Settings = {
  speed: number;
  /** 판정과 노트 표시를 늦추는 양(ms). 입력이 계속 늦게 잡히면 올린다. */
  offsetMs: number;
  /** 판정선 위치(%). 낮을수록 판정선이 올라가고 레인이 짧아진다. */
  judgeLinePercent: number;
  /** 레인의 가로 위치. 화면이 좁으면 값은 그대로 두고 가운데에 그린다. */
  lanePosition: LanePosition;
  /** 노트의 세로 두께. 판정과 낙하 속도에는 영향이 없다. */
  noteThickness: NoteThickness;
  /** 키를 누를 때 타격음을 낸다. */
  hitSound: boolean;
  /** 판정 아래에 FAST / SLOW를 표시한다. */
  showFastSlow: boolean;
  /** 곡을 고르면 하이라이트를 들려준다. */
  previewAudio: boolean;
  laneKeys: LaneKeys;
  /** 모든 소리에 곱하는 음량(%). 음소거해도 그대로 두었다가 해제하면 되돌린다. */
  volume: number;
  muted: boolean;
  /** 플레이 배경 이미지의 어둡기(%). 100이면 이미지를 읽지도 그리지도 않는다. */
  backgroundDim: number;
};

type SettingsState = Settings & {
  setSpeed: (value: number) => void;
  setOffset: (value: number) => void;
  setJudgeLinePercent: (value: number) => void;
  setLanePosition: (value: LanePosition) => void;
  setNoteThickness: (value: NoteThickness) => void;
  setHitSound: (value: boolean) => void;
  setShowFastSlow: (value: boolean) => void;
  setPreviewAudio: (value: boolean) => void;
  setLaneKeys: (value: LaneKeys) => void;
  /** 음량을 바꾸면 음소거도 푼다. */
  setVolume: (value: number) => void;
  setMuted: (value: boolean) => void;
  setBackgroundDim: (value: number) => void;
};

function snap(value: unknown, { min, max, step, initial }: Range) {
  if (typeof value !== "number" || !Number.isFinite(value)) return initial;
  return Math.min(max, Math.max(min, Math.round(value / step) * step));
}

/** 저장할 때와 같은 단위와 범위로 맞춘다. */
export function snapOffset(value: unknown) {
  return snap(value, OFFSET);
}

/** 0%이거나 음소거면 정확히 0이다. 귀에 고르게 들리도록 제곱으로 줄인다. */
export function masterGain({ volume, muted }: Pick<Settings, "volume" | "muted">) {
  return muted ? 0 : (volume / 100) ** 2;
}

/** 다른 수치와 달리 범위나 단위를 벗어난 저장값을 가까운 값으로 맞추지 않고 기본값으로 되돌린다. */
function parseBackgroundDim(value: unknown) {
  return value === snap(value, BACKGROUND_DIM) ? value : BACKGROUND_DIM.initial;
}

function parseLanePosition(value: unknown): LanePosition {
  return value === "left" || value === "right" ? value : "center";
}

type StoredSettings = Partial<Record<keyof Settings | "version", unknown>>;

/**
 * 버전이 없는 저장값의 볼륨이 옛 기본값이면 새 기본값으로 한 번만 낮춘다.
 * 볼륨과 버전을 한 번에 써서, 그 뒤에 고른 80%는 다시 낮추지 않는다. 쓰지 못하면 다음에 다시 시도한다.
 */
function readStored(): StoredSettings | null {
  const stored = readJson(STORAGE_KEY) as StoredSettings | null;
  if (stored?.volume !== OLD_DEFAULT_VOLUME || stored.version !== undefined) return stored;
  const lowered = { ...stored, volume: VOLUME.initial, version: STORED_VERSION };
  writeJson(STORAGE_KEY, lowered);
  return lowered;
}

/** 저장된 값이 없거나 잘못된 항목은 기본값으로 채운다. */
function loadSettings(): Settings {
  const stored = readStored();
  return {
    speed: snap(stored?.speed, SPEED),
    offsetMs: snapOffset(stored?.offsetMs),
    judgeLinePercent: snap(stored?.judgeLinePercent, JUDGE_LINE),
    lanePosition: parseLanePosition(stored?.lanePosition),
    noteThickness: stored?.noteThickness === "thick" ? "thick" : "normal",
    hitSound: stored?.hitSound !== false,
    showFastSlow: stored?.showFastSlow !== false,
    previewAudio: stored?.previewAudio !== false,
    laneKeys: parseLaneKeys(stored?.laneKeys),
    volume: snap(stored?.volume, VOLUME),
    muted: stored?.muted === true,
    backgroundDim: parseBackgroundDim(stored?.backgroundDim),
  };
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  const update = (patch: Partial<Settings>) => {
    set(patch);
    const {
      speed,
      offsetMs,
      judgeLinePercent,
      lanePosition,
      noteThickness,
      hitSound,
      showFastSlow,
      previewAudio,
      laneKeys,
      volume,
      muted,
      backgroundDim,
    } = get();
    writeJson(STORAGE_KEY, {
      version: STORED_VERSION,
      speed,
      offsetMs,
      judgeLinePercent,
      lanePosition,
      noteThickness,
      hitSound,
      showFastSlow,
      previewAudio,
      laneKeys,
      volume,
      muted,
      backgroundDim,
    });
  };
  return {
    ...loadSettings(),
    setSpeed: (value) => update({ speed: snap(value, SPEED) }),
    setOffset: (value) => update({ offsetMs: snapOffset(value) }),
    setJudgeLinePercent: (value) => update({ judgeLinePercent: snap(value, JUDGE_LINE) }),
    setLanePosition: (lanePosition) => update({ lanePosition }),
    setNoteThickness: (noteThickness) => update({ noteThickness }),
    setHitSound: (hitSound) => update({ hitSound }),
    setShowFastSlow: (showFastSlow) => update({ showFastSlow }),
    setPreviewAudio: (previewAudio) => update({ previewAudio }),
    setLaneKeys: (value) => update({ laneKeys: parseLaneKeys(value) }),
    setVolume: (value) => update({ volume: snap(value, VOLUME), muted: false }),
    setMuted: (muted) => update({ muted }),
    setBackgroundDim: (value) => update({ backgroundDim: snap(value, BACKGROUND_DIM) }),
  };
});
