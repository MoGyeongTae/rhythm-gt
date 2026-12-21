import { diffMs } from "./judgment";

/** 120 BPM */
export const BEAT_SEC = 0.5;
export const COUNT_IN_BEATS = 4;
export const MEASURED_BEATS = 8;
/** 박자에서 이보다 먼 탭은 버린다. */
export const TAP_WINDOW_MS = 200;
/** 이보다 적게 잡히면 결과를 내지 않는다. */
export const MIN_TAPS = 4;

/** 탭을 가장 가까운 측정 박자(0부터)에 맞춘다. 오차는 늦으면 양수다. 범위 밖이면 null. */
export function matchTap(songTime: number) {
  const nearest = Math.round(songTime / BEAT_SEC) - COUNT_IN_BEATS;
  const index = Math.min(MEASURED_BEATS - 1, Math.max(0, nearest));
  const errorMs = diffMs(songTime, (COUNT_IN_BEATS + index) * BEAT_SEC);
  return Math.abs(errorMs) <= TAP_WINDOW_MS ? { index, errorMs } : null;
}

/** 오차의 중앙값(ms, 정수). 탭이 모자라면 null. */
export function medianError(errors: readonly number[]) {
  if (errors.length < MIN_TAPS) return null;
  const sorted = [...errors].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return Math.round((sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2);
}

export type CalibrationProgress = {
  /** 카운트인을 포함해 지금 울린 박자(0부터). 첫 박자 전에는 -1. */
  beat: number;
  /** 측정 박자마다 탭을 받았는지 */
  hits: readonly boolean[];
};

export const INITIAL_PROGRESS: CalibrationProgress = {
  beat: -1,
  hits: Array.from({ length: MEASURED_BEATS }, () => false),
};
