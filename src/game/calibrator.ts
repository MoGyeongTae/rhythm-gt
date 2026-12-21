import { AudioPlayer } from "../audio/player";
import { renderClicks } from "../audio/synth";
import { diffMs } from "./engine/judgment";

/** 120 BPM */
const BEAT_SEC = 0.5;
export const COUNT_IN_BEATS = 4;
export const MEASURED_BEATS = 8;
/** 박자에서 이보다 먼 탭은 버린다. */
const TAP_WINDOW_MS = 200;
/** 이보다 적게 잡히면 결과를 내지 않는다. */
export const MIN_TAPS = 4;

const LEAD_IN_SEC = 0.6;
const COUNT_IN_HZ = 660;
const MEASURED_HZ = 1760;

const TOTAL_BEATS = COUNT_IN_BEATS + MEASURED_BEATS;
const LAST_BEAT_SEC = (TOTAL_BEATS - 1) * BEAT_SEC;

const renderTrack = () =>
  renderClicks(
    Array.from({ length: TOTAL_BEATS }, (_, beat) => ({
      time: beat * BEAT_SEC,
      frequency: beat < COUNT_IN_BEATS ? COUNT_IN_HZ : MEASURED_HZ,
    })),
  );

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

type Listener = {
  onProgress: (progress: CalibrationProgress) => void;
  onFinish: (errors: number[]) => void;
};

/**
 * 클릭 트랙을 틀고 탭의 오차를 모은다. React를 모른다.
 *
 * 인게임과 같은 AudioPlayer로 재생하고 같은 songTime으로 탭 시각을 읽는다. 인게임이 출력 지연을 따로 빼지
 * 않으므로 여기서도 빼지 않는다. 현재 오프셋은 섞지 않아서 나온 오차가 그대로 새 오프셋이 된다.
 */
export class Calibrator {
  private readonly player = new AudioPlayer();
  private listener: Listener | null = null;
  private frameId = 0;
  private beat = -1;
  private errors = new Map<number, number>();

  /** 사용자 입력 이벤트 안에서 불러야 자동 재생 정책에 막히지 않는다. */
  start(listener: Listener) {
    this.stop();
    this.listener = listener;
    this.beat = -1;
    this.errors = new Map();
    this.player.play(renderTrack(), LEAD_IN_SEC);
    this.frameId = requestAnimationFrame(this.tick);
  }

  tap() {
    if (!this.listener) return;
    const match = matchTap(this.player.songTime);
    if (!match || this.errors.has(match.index)) return;
    this.errors.set(match.index, match.errorMs);
    this.publish();
  }

  stop() {
    cancelAnimationFrame(this.frameId);
    this.listener = null;
    this.player.stop();
  }

  dispose() {
    this.stop();
    this.player.dispose();
  }

  /** songTime은 부를 때마다 오디오 시계에 조금씩 맞춰지므로 인게임처럼 매 프레임 읽는다. */
  private readonly tick = () => {
    if (!this.listener) return;
    const { songTime } = this.player;
    if (diffMs(songTime, LAST_BEAT_SEC) > TAP_WINDOW_MS) {
      const { onFinish } = this.listener;
      this.stop();
      onFinish([...this.errors.values()]);
      return;
    }
    this.frameId = requestAnimationFrame(this.tick);
    const beat = Math.min(TOTAL_BEATS - 1, Math.max(-1, Math.floor(songTime / BEAT_SEC)));
    if (beat === this.beat) return;
    this.beat = beat;
    this.publish();
  };

  private publish() {
    this.listener?.onProgress({
      beat: this.beat,
      hits: INITIAL_PROGRESS.hits.map((_, index) => this.errors.has(index)),
    });
  }
}
