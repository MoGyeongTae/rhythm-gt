import { diffMs } from "../game/engine/judgment";
import { isValidBeatSec } from "../game/engine/timing";
import type { Chart } from "./types";

/** 문제 하나에 남기는 예시 수. 나머지는 개수만 센다. */
const MAX_EXAMPLES = 5;

/**
 * empty: 노트가 없음
 * lane: 레인이 0~3 정수가 아님
 * time: 시각이 유한한 0 이상이 아님
 * duration: 길이가 유한한 양수가 아님
 * end: 곡이 끝난 뒤에 끝남
 * order: 앞 노트보다 이름
 * overlap: 같은 레인의 앞선 노트와 겹침(같은 시각 포함)
 * timing-time, timing-beat: 변속 지점의 시각이나 박 길이를 쓸 수 없음
 */
export type ChartIssueKind =
  | "empty"
  | "lane"
  | "time"
  | "duration"
  | "end"
  | "order"
  | "overlap"
  | "timing-time"
  | "timing-beat";

/** 같은 종류의 문제를 하나로 묶으므로 목록은 종류의 수보다 길어지지 않는다. */
export type ChartIssue = {
  kind: ChartIssueKind;
  count: number;
  /** 먼저 찾은 몇 개의 인덱스. timing-은 timingPoints, 나머지는 notes의 인덱스다. empty는 비어 있다. */
  examples: number[];
};

/**
 * 채보를 플레이할 수 있는지 확인한다. 빈 배열이면 정상이다.
 * 끝과 끝이 맞닿은 노트는 1µs에서 반올림해 비교하므로 소수 오차로 걸리지 않는다.
 */
export function validateChart(
  { notes, timingPoints = [] }: Pick<Chart, "notes" | "timingPoints">,
  durationSec: number,
): ChartIssue[] {
  const issues = new Map<ChartIssueKind, ChartIssue>();
  const report = (kind: ChartIssueKind, index?: number) => {
    const issue = issues.get(kind) ?? { kind, count: 0, examples: [] };
    issues.set(kind, issue);
    issue.count += 1;
    if (index !== undefined && issue.examples.length < MAX_EXAMPLES) issue.examples.push(index);
  };

  if (notes.length === 0) report("empty");

  /** 값이 올바른 노트. 겹침은 이 노트끼리만 확인한다. */
  const spans: Array<{ index: number; lane: number; time: number; endTime: number }> = [];
  notes.forEach(({ time, lane, duration }, index) => {
    const isLaneValid = Number.isInteger(lane) && lane >= 0 && lane <= 3;
    const isTimeValid = Number.isFinite(time) && time >= 0;
    const isDurationValid = duration === undefined || (Number.isFinite(duration) && duration > 0);
    if (!isLaneValid) report("lane", index);
    if (!isTimeValid) report("time", index);
    if (!isDurationValid) report("duration", index);
    if (index > 0 && time < notes[index - 1].time) report("order", index);
    if (!isTimeValid || !isDurationValid) return;

    const endTime = time + (duration ?? 0);
    if (!(diffMs(endTime, durationSec) <= 0)) report("end", index);
    if (isLaneValid) spans.push({ index, lane, time, endTime });
  });

  // 롱노트가 끝나는 시각에 시작하는 노트는 겹치지 않은 것으로 본다. 끝나기 150ms 전부터 떼도 완주이고,
  // 끝까지 눌러도 그 시각에 완주하므로 다시 눌러 다음 노트를 칠 수 있다.
  spans.sort((a, b) => a.time - b.time || a.index - b.index);
  const previous = new Map<number, { time: number; endTime: number }>();
  for (const { index, lane, time, endTime } of spans) {
    const last = previous.get(lane);
    if (last && (diffMs(time, last.time) <= 0 || diffMs(time, last.endTime) < 0)) report("overlap", index);
    previous.set(lane, { time, endTime: Math.max(endTime, last?.endTime ?? 0) });
  }

  timingPoints.forEach(({ time, beatSec }, index) => {
    if (!Number.isFinite(time)) report("timing-time", index);
    if (!isValidBeatSec(beatSec)) report("timing-beat", index);
  });

  return [...issues.values()];
}
