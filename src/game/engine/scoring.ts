import type { JudgmentKind, TimingKind } from "./judgment";

/** 높은 순서 */
export const RANKS = ["S+", "S", "A", "B", "C", "D"] as const;
export type Rank = (typeof RANKS)[number];
export type JudgmentCounts = Record<JudgmentKind, number>;
export type TimingCounts = Record<TimingKind, number>;
/** AP: ALL PERFECT. FC: FULL COMBO. 둘 중 높은 하나만 갖는다. */
export type ClearMark = "AP" | "FC";

export const MAX_SCORE = 1_000_000;
/** 만점 중 판정이 차지하는 비율. 나머지는 최대 콤보 비율로 준다. */
const JUDGMENT_SHARE = 0.9;
/** 이 정확도 이상이면 클리어. 랭크 D는 항상 클리어 실패다. */
export const CLEAR_ACCURACY = 70;

/** 판정별 정확도 가중치(%) */
const WEIGHT: Record<JudgmentKind, number> = { perfect: 100, good: 70, bad: 30, miss: 0 };

const RANK_FLOOR: ReadonlyArray<[Rank, number]> = [
  ["S", 95],
  ["A", 90],
  ["B", 80],
  ["C", CLEAR_ACCURACY],
];

function weightedSum(counts: JudgmentCounts) {
  return counts.perfect * WEIGHT.perfect + counts.good * WEIGHT.good + counts.bad * WEIGHT.bad;
}

/** 지금까지 판정한 노트 기준 정확도(0~100). 판정이 없으면 100. */
export function calcAccuracy(counts: JudgmentCounts) {
  const judged = counts.perfect + counts.good + counts.bad + counts.miss;
  return judged === 0 ? 100 : weightedSum(counts) / judged;
}

export function calcScore(
  counts: JudgmentCounts,
  totalNotes: number,
  maxCombo: number,
  maxPossibleCombo: number,
) {
  if (totalNotes === 0) return 0;
  const judgment = weightedSum(counts) / (100 * totalNotes);
  const combo = maxCombo / maxPossibleCombo;
  return Math.round(MAX_SCORE * (JUDGMENT_SHARE * judgment + (1 - JUDGMENT_SHARE) * combo));
}

/** 롱노트를 중간에 떼면 콤보가 모자라거나 MISS가 남으므로 둘 다 확인한다. */
export function calcMark(
  { good, bad, miss }: JudgmentCounts,
  maxCombo: number,
  maxPossibleCombo: number,
): ClearMark | null {
  if (maxPossibleCombo === 0 || maxCombo !== maxPossibleCombo || bad > 0 || miss > 0) return null;
  return good === 0 ? "AP" : "FC";
}

/** S+는 ALL PERFECT에만 준다. 나머지는 정확도로 정한다. */
export function calcRank(accuracy: number, mark: ClearMark | null): Rank {
  if (mark === "AP") return "S+";
  return RANK_FLOOR.find(([, floor]) => accuracy >= floor)?.[0] ?? "D";
}

/** 100%가 아닌 값이 100.00으로 보이지 않게 내림한다. */
export function formatAccuracy(accuracy: number) {
  return (Math.floor(accuracy * 100 + 1e-6) / 100).toFixed(2);
}
