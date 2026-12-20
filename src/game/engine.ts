import type { ChartNote, Lane } from "../charts/types";
import { diffMs, judgeTiming, MISS_WINDOW_MS, type JudgmentKind } from "./judgment";
import {
  calcAccuracy,
  calcRank,
  calcScore,
  CLEAR_ACCURACY,
  type JudgmentCounts,
  type Rank,
} from "./scoring";

export type SessionNote = {
  readonly time: number;
  readonly lane: Lane;
  judgment: JudgmentKind | null;
};

export type JudgmentEvent = {
  kind: JudgmentKind;
  lane: Lane;
  /** 판정된 채보 시각(초) */
  at: number;
  /** 입력 오차(ms). 양수면 늦음. */
  errorMs: number;
};

export type SessionStats = {
  score: number;
  accuracy: number;
  combo: number;
  maxCombo: number;
  counts: JudgmentCounts;
};

export type SessionResult = SessionStats & {
  totalNotes: number;
  rank: Rank;
  cleared: boolean;
  fullCombo: boolean;
};

/**
 * 한 판의 판정 상태. 렌더링, 오디오, React를 모르며 시각은 모두 호출자가 초 단위로 넘긴다.
 */
export class GameSession {
  readonly notes: readonly SessionNote[];
  private readonly counts: JudgmentCounts = { perfect: 0, good: 0, bad: 0, miss: 0 };
  private combo = 0;
  private maxCombo = 0;
  private judged = 0;
  /** 이 인덱스 앞의 노트는 모두 판정이 끝났다. */
  private head = 0;

  constructor(chart: readonly ChartNote[]) {
    this.notes = chart
      .map(({ time, lane }) => ({ time, lane, judgment: null }))
      .sort((a, b) => a.time - b.time || a.lane - b.lane);
  }

  /** 아직 판정하지 않은 첫 노트의 인덱스. 렌더러가 탐색을 시작할 위치로도 쓴다. */
  get firstPending() {
    return this.head;
  }

  get isComplete() {
    return this.judged === this.notes.length;
  }

  /** 시간을 진행해 300ms 이상 늦은 노트를 MISS로 처리한다. */
  advance(time: number): JudgmentEvent[] {
    const missed: JudgmentEvent[] = [];
    for (let i = this.head; i < this.notes.length; i += 1) {
      const note = this.notes[i];
      const errorMs = diffMs(time, note.time);
      if (errorMs < MISS_WINDOW_MS) break;
      if (note.judgment === null) missed.push(this.record(note, "miss", time, errorMs));
    }
    this.skipJudged();
    return missed;
  }

  /** 레인 입력을 가장 가까운 미판정 노트에 적용한다. 범위 안에 노트가 없으면 null. */
  press(lane: Lane, time: number): JudgmentEvent | null {
    let nearest: SessionNote | null = null;
    let nearestError = Infinity;

    for (let i = this.head; i < this.notes.length; i += 1) {
      const note = this.notes[i];
      const errorMs = diffMs(time, note.time);
      if (errorMs <= -MISS_WINDOW_MS) break;
      if (note.lane !== lane || note.judgment !== null) continue;
      if (Math.abs(errorMs) < Math.abs(nearestError)) {
        nearest = note;
        nearestError = errorMs;
      }
    }

    if (!nearest) return null;
    const kind = judgeTiming(nearestError);
    if (!kind) return null;

    const event = this.record(nearest, kind, time, nearestError);
    this.skipJudged();
    return event;
  }

  stats(): SessionStats {
    return {
      score: calcScore(this.counts, this.maxCombo, this.notes.length),
      accuracy: calcAccuracy(this.counts),
      combo: this.combo,
      maxCombo: this.maxCombo,
      counts: { ...this.counts },
    };
  }

  result(): SessionResult {
    const stats = this.stats();
    return {
      ...stats,
      totalNotes: this.notes.length,
      rank: calcRank(stats.accuracy),
      cleared: stats.accuracy >= CLEAR_ACCURACY,
      fullCombo: this.notes.length > 0 && this.maxCombo === this.notes.length,
    };
  }

  private record(note: SessionNote, kind: JudgmentKind, at: number, errorMs: number): JudgmentEvent {
    note.judgment = kind;
    this.counts[kind] += 1;
    this.judged += 1;
    // BAD와 MISS는 콤보를 끊는다.
    this.combo = kind === "perfect" || kind === "good" ? this.combo + 1 : 0;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    return { kind, lane: note.lane, at, errorMs };
  }

  private skipJudged() {
    while (this.head < this.notes.length && this.notes[this.head].judgment !== null) this.head += 1;
  }
}
