export type JudgmentKind = "perfect" | "good" | "bad" | "miss";

/** 판정 범위(ms). PERFECT와 GOOD은 경계를 포함하고, BAD는 300ms 미만이다. */
export const PERFECT_WINDOW_MS = 50;
export const GOOD_WINDOW_MS = 150;
export const MISS_WINDOW_MS = 300;

/** 초 단위 시각의 차이를 ms로 바꾼다. 1.05 - 1.0 같은 부동소수점 오차가 경계를 넘지 않게 1µs에서 반올림한다. */
export function diffMs(songTime: number, noteTime: number) {
  return Math.round((songTime - noteTime) * 1e6) / 1e3;
}

/** 입력 오차(ms, 음수면 빠름)를 판정한다. 범위 밖이면 null. */
export function judgeTiming(errorMs: number): Exclude<JudgmentKind, "miss"> | null {
  const distance = Math.abs(errorMs);
  if (distance <= PERFECT_WINDOW_MS) return "perfect";
  if (distance <= GOOD_WINDOW_MS) return "good";
  if (distance < MISS_WINDOW_MS) return "bad";
  return null;
}
