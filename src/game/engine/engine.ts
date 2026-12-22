import type { ChartNote, Lane, TimingPoint } from "../../charts/types";
import {
  classifyTiming,
  diffMs,
  judgeTiming,
  MISS_WINDOW_MS,
  type JudgmentKind,
  type TimingKind,
} from "./judgment";
import {
  calcAccuracy,
  calcMark,
  calcRank,
  calcScore,
  CLEAR_ACCURACY,
  type ClearMark,
  type JudgmentCounts,
  type Rank,
  type TimingCounts,
} from "./scoring";
import { holdTickTimes } from "./timing";

/** 끝까지 이 시간(ms) 이하로 남았을 때 떼면 끝까지 누른 것으로 본다. 머리의 판정 범위와는 따로 정한다. */
export const RELEASE_WINDOW_MS = 150;
/** 끝난 노트를 이만큼(ms) 지난 뒤에 탐색과 화면에서 뺀다. 느린 배속에서도 놓친 롱노트의 꼬리가 데크 뒤로 들어갈 시간을 둔다. */
const PASSED_AFTER_MS = 300;

/**
 * pending: 아직 치지 않음. holding: 롱노트를 누르는 중.
 * completed: 단타를 맞혔거나 롱노트를 끝까지 누름. missed: 머리를 놓침. dropped: 롱노트를 중간에 뗌.
 */
export type NoteState = "pending" | "holding" | "completed" | "missed" | "dropped";

export type SessionNote = {
  readonly time: number;
  readonly lane: Lane;
  /** 롱노트가 끝나는 시각. 단타는 time과 같다. */
  readonly endTime: number;
  /** 누르고 있으면 콤보가 오르는 시각. 단타는 비어 있다. */
  readonly tickTimes: readonly number[];
  state: NoteState;
  /** 확정된 판정. 롱노트는 머리 판정이고, 중간에 떼면 miss로 바뀐다. */
  judgment: JudgmentKind | null;
  /** 맞힌 입력이 빨랐는지 늦었는지. 치지 않았거나 MISS면 null. */
  timing: TimingKind | null;
  /** 지금까지 받은 틱 수 */
  ticks: number;
  /** 일시정지에서 돌아왔는데 키가 떨어져 있을 때 다시 눌러야 하는 기한. 누르고 있으면 null. */
  graceUntil: number | null;
  /** 롱노트를 놓친 시각. 이보다 앞의 몸통은 이미 지나갔다. */
  droppedAt: number | null;
};

export type GameEvent = {
  /** tick: 롱노트 유지로 콤보 증가. complete: 롱노트 완주. 나머지는 노트 판정. */
  kind: JudgmentKind | "tick" | "complete";
  lane: Lane;
  /** 일어난 채보 시각(초) */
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
  /** 모든 노트를 맞히고 롱노트를 끝까지 눌렀을 때의 콤보 */
  maxPossibleCombo: number;
  rank: Rank;
  cleared: boolean;
  mark: ClearMark | null;
  /** MISS를 뺀 판정의 분포. 합이 PERFECT + GOOD + BAD와 같다. */
  timings: TimingCounts;
};

export function isLong(note: SessionNote) {
  return note.endTime > note.time;
}

function createNote(
  { time, lane, duration = 0 }: ChartNote,
  timingPoints: readonly TimingPoint[],
): SessionNote {
  return {
    time,
    lane,
    endTime: time + duration,
    tickTimes: holdTickTimes(timingPoints, time, duration),
    state: "pending",
    judgment: null,
    timing: null,
    ticks: 0,
    graceUntil: null,
    droppedAt: null,
  };
}

/**
 * 한 판의 판정 상태. 렌더링, 오디오, React를 모르며 시각은 모두 호출자가 초 단위로 넘긴다.
 *
 * 노트 하나는 판정 하나로 센다. 롱노트는 머리 판정으로 세고, 중간에 떼면 그 판정을 MISS로 바꾼다.
 */
export class GameSession {
  readonly notes: readonly SessionNote[];
  readonly maxPossibleCombo: number;
  /** 레인별로 누르고 있는 롱노트 */
  readonly holds: Array<SessionNote | null> = [null, null, null, null];
  private readonly counts: JudgmentCounts = { perfect: 0, good: 0, bad: 0, miss: 0 };
  private readonly timings: TimingCounts = { fast: 0, just: 0, slow: 0 };
  private combo = 0;
  private maxCombo = 0;
  private finished = 0;
  /** 이 인덱스 앞의 노트는 모두 끝났고 화면에서도 지나갔다. */
  private head = 0;

  /** timingPoints는 resolveTimingPoints의 결과여야 한다. */
  constructor(notes: readonly ChartNote[], timingPoints: readonly TimingPoint[]) {
    this.notes = notes
      .map((note) => createNote(note, timingPoints))
      .sort((a, b) => a.time - b.time || a.lane - b.lane);
    this.maxPossibleCombo = this.notes.reduce((sum, note) => sum + 1 + note.tickTimes.length, 0);
  }

  /** 아직 지나가지 않은 첫 노트의 인덱스. 렌더러가 탐색을 시작할 위치로도 쓴다. */
  get firstActive() {
    return this.head;
  }

  get isComplete() {
    return this.finished === this.notes.length;
  }

  /**
   * 시간을 진행해 틱, 완주, MISS를 일어난 순서대로 처리한다.
   * 순서와 시각이 채보로만 정해지므로 호출 간격이 달라도 결과가 같다.
   */
  advance(time: number): GameEvent[] {
    const events: GameEvent[] = [];
    for (;;) {
      let next = this.firstPending();
      let nextAt = next ? next.time + MISS_WINDOW_MS / 1000 : Infinity;
      for (const hold of this.holds) {
        if (!hold) continue;
        const at = this.nextHoldTime(hold);
        if (at > nextAt) continue;
        next = hold;
        nextAt = at;
      }
      if (!next || diffMs(time, nextAt) < 0) break;

      if (next.state === "pending") events.push(this.miss(next, nextAt));
      else if (next.graceUntil !== null) events.push(this.drop(next, nextAt));
      else if (next.ticks < next.tickTimes.length) events.push(this.tick(next, nextAt));
      else events.push(this.complete(next, nextAt));
    }
    this.skipPassed(time);
    return events;
  }

  /**
   * 레인 입력을 판정 범위 안에 있는 가장 이른 노트에 적용한다. 연타에서 뒤 노트가 먼저 맞지 않게 시간순으로 짝짓는다.
   * 범위 안에 노트가 없으면 무시한다. 유예 중인 롱노트가 있으면 이어서 누른 것으로 본다.
   */
  press(lane: Lane, time: number): GameEvent[] {
    const events = this.advance(time);
    const hold = this.holds[lane];
    if (hold) {
      hold.graceUntil = null;
      events.push(...this.advance(time));
      if (this.holds[lane]) return events;
    }

    // 이미 늦은 노트는 위의 advance가 MISS로 처리했고, 노트는 시간순이므로 처음 만난 노트가 가장 이르다.
    for (let i = this.head; i < this.notes.length; i += 1) {
      const note = this.notes[i];
      const errorMs = diffMs(time, note.time);
      if (errorMs <= -MISS_WINDOW_MS) break;
      if (note.lane !== lane || note.state !== "pending") continue;
      const kind = judgeTiming(errorMs);
      if (!kind) continue;
      events.push(this.hit(note, kind, time, errorMs));
      break;
    }
    return events;
  }

  /** 키를 뗀다. 끝까지 150ms 이하로 남았으면 남은 틱까지 받고 완주, 아니면 MISS. */
  release(lane: Lane, time: number): GameEvent[] {
    return this.letGo(lane, time, 0);
  }

  /**
   * 일시정지 동안 키가 떨어진 롱노트를 바로 MISS로 처리하지 않고 graceSec 안에 다시 누르도록 기다린다.
   * 그동안 틱은 멈추고, 다시 누르면 지나간 틱을 받는다. 다시 누르기 전에는 기한이 늘어나지 않는다.
   */
  loosen(lane: Lane, time: number, graceSec: number): GameEvent[] {
    return this.letGo(lane, time, graceSec);
  }

  stats(): SessionStats {
    return {
      score: calcScore(this.counts, this.notes.length, this.maxCombo, this.maxPossibleCombo),
      accuracy: calcAccuracy(this.counts),
      combo: this.combo,
      maxCombo: this.maxCombo,
      counts: { ...this.counts },
    };
  }

  result(): SessionResult {
    const stats = this.stats();
    const mark = calcMark(stats.counts, stats.maxCombo, this.maxPossibleCombo);
    return {
      ...stats,
      maxPossibleCombo: this.maxPossibleCombo,
      rank: calcRank(stats.accuracy, mark),
      cleared: stats.accuracy >= CLEAR_ACCURACY,
      mark,
      timings: { ...this.timings },
    };
  }

  private letGo(lane: Lane, time: number, graceSec: number): GameEvent[] {
    const events = this.advance(time);
    const hold = this.holds[lane];
    if (!hold || hold.graceUntil !== null) return events;

    if (diffMs(hold.endTime, time) <= RELEASE_WINDOW_MS) {
      while (hold.ticks < hold.tickTimes.length) events.push(this.tick(hold, time));
      events.push(this.complete(hold, time));
    } else if (graceSec > 0) {
      hold.graceUntil = time + graceSec;
    } else {
      events.push(this.drop(hold, time));
    }
    return events;
  }

  private hit(note: SessionNote, kind: Exclude<JudgmentKind, "miss">, at: number, errorMs: number): GameEvent {
    note.judgment = kind;
    this.counts[kind] += 1;
    note.timing = classifyTiming(errorMs);
    this.timings[note.timing] += 1;
    if (isLong(note)) {
      note.state = "holding";
      this.holds[note.lane] = note;
    } else {
      note.state = "completed";
      this.finished += 1;
    }
    // BAD와 MISS는 콤보를 끊는다.
    if (kind === "bad") this.combo = 0;
    else this.addCombo();
    return { kind, lane: note.lane, at, errorMs };
  }

  private nextHoldTime(hold: SessionNote) {
    if (hold.graceUntil !== null) return hold.graceUntil;
    return hold.tickTimes[hold.ticks] ?? hold.endTime;
  }

  private firstPending() {
    for (let i = this.head; i < this.notes.length; i += 1) {
      if (this.notes[i].state === "pending") return this.notes[i];
    }
    return null;
  }

  private tick(note: SessionNote, at: number): GameEvent {
    note.ticks += 1;
    this.addCombo();
    return { kind: "tick", lane: note.lane, at, errorMs: 0 };
  }

  private complete(note: SessionNote, at: number): GameEvent {
    note.state = "completed";
    this.holds[note.lane] = null;
    this.finished += 1;
    return { kind: "complete", lane: note.lane, at, errorMs: 0 };
  }

  private miss(note: SessionNote, at: number): GameEvent {
    note.state = "missed";
    return this.fail(note, at);
  }

  private drop(note: SessionNote, at: number): GameEvent {
    note.state = "dropped";
    note.droppedAt = at;
    this.holds[note.lane] = null;
    return this.fail(note, at);
  }

  private fail(note: SessionNote, at: number): GameEvent {
    if (note.judgment) this.counts[note.judgment] -= 1;
    if (note.timing) this.timings[note.timing] -= 1;
    note.judgment = "miss";
    note.timing = null;
    this.counts.miss += 1;
    this.finished += 1;
    this.combo = 0;
    return { kind: "miss", lane: note.lane, at, errorMs: diffMs(at, note.time) };
  }

  private addCombo() {
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
  }

  /** 놓친 롱노트의 몸통은 판정이 끝난 뒤에도 내려오므로 꼬리가 지나갈 때까지 남긴다. */
  private skipPassed(time: number) {
    while (this.head < this.notes.length) {
      const note = this.notes[this.head];
      if (note.state === "pending" || note.state === "holding") break;
      if (diffMs(time, note.endTime) < PASSED_AFTER_MS) break;
      this.head += 1;
    }
  }
}
