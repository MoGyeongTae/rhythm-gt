import type { TimingPoint } from "../../charts/types";

/**
 * 변속 규칙
 * - 지점의 박 길이는 다음 지점 전까지 쓴다. 첫 지점보다 앞은 첫 지점의 박 길이를 쓴다.
 * - 마디선은 지점마다 다시 세고 다음 지점 전까지만 긋는다. 첫 지점의 앞쪽은 거꾸로 세어 0초까지 긋는다.
 * - 틱은 롱노트 머리부터 반 박씩 센다. 도중에 변속하면 남은 박을 새 박 길이로 이어 센다.
 */

/** 마디선 간격(박) */
const BAR_LINE_BEATS = 2;
/** 롱노트를 누르고 있는 동안 콤보가 오르는 간격(박) */
const TICK_BEATS = 0.5;

/** 6000 BPM. 이보다 짧은 박은 선과 틱이 끝없이 늘어나므로 잘못된 값으로 본다. */
const MIN_BEAT_SEC = 0.01;
/** 쓸 수 있는 지점도 BPM도 없을 때의 박 길이(120 BPM) */
const FALLBACK_BEAT_SEC = 0.5;
/** 곡이나 롱노트의 길이가 잘못돼도 계산이 끝나게 하는 상한 */
const MAX_BAR_LINES = 20_000;
const MAX_TICKS = 10_000;

/** 이보다 가까운 마디선은 같은 시각으로 본다. ms로 반올림한 지점 바로 앞에 선이 겹쳐 그려지지 않게 한다. */
const SAME_TIME_SEC = 1e-3;
/** 채보 시각의 반올림 오차로 마지막 틱이 빠지지 않게 두는 여유(틱) */
const TICK_TOLERANCE = 1e-3;

export function isValidBeatSec(beatSec: number) {
  return Number.isFinite(beatSec) && beatSec >= MIN_BEAT_SEC;
}

/**
 * 잘못된 지점을 빼고 시간순으로 정렬한다. 시각이 같으면 뒤에 적은 지점을 쓴다.
 * 남는 지점이 없으면 0초부터 bpm을 쓰므로 결과에는 언제나 지점이 하나 이상 있다.
 */
export function resolveTimingPoints(
  timingPoints: readonly TimingPoint[] | undefined,
  bpm: number,
): TimingPoint[] {
  const points = (timingPoints ?? [])
    .filter(({ time, beatSec }) => Number.isFinite(time) && isValidBeatSec(beatSec))
    .sort((a, b) => a.time - b.time)
    .filter(({ time }, index, sorted) => time !== sorted[index + 1]?.time);
  if (points.length > 0) return points;
  const beatSec = 60 / bpm;
  return [{ time: 0, beatSec: isValidBeatSec(beatSec) ? beatSec : FALLBACK_BEAT_SEC }];
}

/** 0초부터 durationSec까지의 마디선 시각. points는 resolveTimingPoints의 결과여야 한다. */
export function barLineTimes(points: readonly TimingPoint[], durationSec: number): number[] {
  const times: number[] = [];
  for (const [index, { time: start, beatSec }] of points.entries()) {
    const interval = beatSec * BAR_LINE_BEATS;
    const end = (points[index + 1]?.time ?? Infinity) - SAME_TIME_SEC;
    const firstVisible = Math.ceil((-SAME_TIME_SEC - start) / interval);
    // 오차가 쌓이지 않게 더해 가지 않고 순번을 곱한다.
    for (let i = index === 0 ? firstVisible : Math.max(0, firstVisible); ; i += 1) {
      const time = Math.max(0, start + i * interval);
      if (!(time < end && time <= durationSec)) break;
      if (times.length === MAX_BAR_LINES) return times;
      times.push(time);
    }
  }
  return times;
}

/** 정렬된 times에서 time보다 이르지 않은 첫 인덱스. 없으면 times.length. */
export function firstIndexFrom(times: readonly number[], time: number) {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (times[middle] < time) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * 롱노트의 틱 시각. 단타면 비어 있고, 롱노트면 아무리 짧아도 하나는 있다. 끝나는 시각을 넘지 않는다.
 * points는 resolveTimingPoints의 결과여야 한다.
 */
export function holdTickTimes(
  points: readonly TimingPoint[],
  time: number,
  duration: number,
): number[] {
  const ticks: number[] = [];
  if (!(duration > 0)) return ticks;

  const endTime = time + duration;
  let start = time;
  /** start까지 지나온 틱 수. 변속이 틱 사이에 있으면 소수가 된다. */
  let passed = 0;
  for (let i = segmentIndex(points, time); ; i += 1) {
    const tickSec = points[i].beatSec * TICK_BEATS;
    const next = points[i + 1]?.time ?? Infinity;
    const isLast = next >= endTime;
    const total = passed + (isLast ? duration - (start - time) : next - start) / tickSec;
    const count = isLast ? Math.max(1, Math.floor(total + TICK_TOLERANCE)) : Math.floor(total);
    while (ticks.length < count) {
      if (ticks.length === MAX_TICKS) return ticks;
      ticks.push(Math.min(endTime, start + (ticks.length + 1 - passed) * tickSec));
    }
    if (isLast) return ticks;
    start = next;
    passed = total;
  }
}

/** time이 속한 지점의 인덱스. 첫 지점보다 앞이면 첫 지점이다. */
function segmentIndex(points: readonly TimingPoint[], time: number) {
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (points[middle].time <= time) low = middle;
    else high = middle - 1;
  }
  return low;
}
