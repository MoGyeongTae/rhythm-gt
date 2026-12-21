import type { ChartNote, TimingPoint } from "../../charts/types";
import { diffMs } from "../../game/engine/judgment";
import { resolveTimingPoints } from "../../game/engine/timing";

const MIN_LEVEL = 1;
const MAX_LEVEL = 15;
/** 가장 빽빽한 구간을 재는 창 */
const PEAK_WINDOW_SEC = 4;

const FALLBACK_BPM = 120;

/**
 * 플레이할 수 있게 노트를 정리한다.
 * - 음원 밖에서 시작하는 노트는 빼고, 음원을 넘어 끝나는 롱노트는 음원 끝에서 자른다.
 * - 같은 레인, 같은 시각의 노트는 가장 긴 것 하나만 남긴다.
 * - 롱노트가 끝나기 전에 같은 레인의 다음 노트가 오면 그 노트가 시작할 때 끝난 것으로 본다.
 */
export function cleanNotes(notes: readonly ChartNote[], durationSec: number): ChartNote[] {
  const sorted = notes
    .filter(({ time }) => time >= 0 && diffMs(time, durationSec) <= 0)
    .sort((a, b) => a.time - b.time || a.lane - b.lane || (b.duration ?? 0) - (a.duration ?? 0));

  const cleaned: ChartNote[] = [];
  const previous = new Map<number, ChartNote>();
  for (const { time, lane, duration = 0 } of sorted) {
    const last = previous.get(lane);
    if (last && diffMs(time, last.time) <= 0) continue;
    if (last?.duration && last.time + last.duration > time) last.duration = time - last.time;

    const note: ChartNote = { time, lane };
    const available = Math.min(duration, durationSec - time);
    if (diffMs(available, 0) > 0) note.duration = available;
    previous.set(lane, note);
    cleaned.push(note);
  }
  return cleaned;
}

/** 가장 오래 쓰인 BPM. 채보마다 쓴 시간을 모두 더한다. */
export function mainBpm(charts: readonly (readonly TimingPoint[])[], durationSec: number) {
  /** 반올림 오차로 갈라지지 않게 0.01 BPM 단위로 모은다. */
  const usedSec = new Map<number, number>();
  for (const timingPoints of charts) {
    if (timingPoints.length === 0) continue;
    const points = resolveTimingPoints(timingPoints, FALLBACK_BPM);
    points.forEach(({ time, beatSec }, index) => {
      const start = index === 0 ? 0 : Math.max(0, time);
      const end = Math.min(durationSec, points[index + 1]?.time ?? Infinity);
      const bpm = Math.round(6000 / beatSec) / 100;
      usedSec.set(bpm, (usedSec.get(bpm) ?? 0) + Math.max(0, end - start));
    });
  }
  let main = FALLBACK_BPM;
  let longest = -1;
  for (const [bpm, sec] of usedSec) {
    if (sec > longest) [main, longest] = [bpm, sec];
  }
  return main;
}

/**
 * 노트 밀도로 매긴 1~15 레벨. 전체 평균과 가장 빽빽한 4초의 평균을 쓰고, 롱노트가 많으면 조금 올린다.
 * 계수는 내장 곡 여섯 채보의 레벨(3~9)에 맞췄다.
 */
export function estimateLevel(notes: readonly ChartNote[]) {
  if (notes.length === 0) return MIN_LEVEL;
  const span = Math.max(PEAK_WINDOW_SEC, notes[notes.length - 1].time - notes[0].time);
  let peakCount = 0;
  let first = 0;
  notes.forEach(({ time }, index) => {
    while (time - notes[first].time >= PEAK_WINDOW_SEC) first += 1;
    peakCount = Math.max(peakCount, index - first + 1);
  });
  const density = (notes.length / span + peakCount / PEAK_WINDOW_SEC) / 2;
  const longRatio = notes.filter(({ duration }) => duration !== undefined).length / notes.length;
  const level = Math.round(1.6 * density ** 0.8 * (1 + 0.25 * longRatio));
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));
}
