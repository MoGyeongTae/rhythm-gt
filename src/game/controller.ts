import { AudioPlayer } from "../audio/player";
import { getDurationSec, loadChartBody, type ChartBody, type Lane } from "../charts/types";
import { SongMissingError } from "../library/errors";
import { EMPTY_STATS, getSelection, useGameStore, type Round } from "../store/gameStore";
import { useRecordStore } from "../store/recordStore";
import { useSettingsStore } from "../store/settingsStore";
import { GameSession, type GameEvent } from "./engine/engine";
import { barLineTimes, resolveTimingPoints } from "./engine/timing";
import { Previewer } from "./previewer";
import { LANES } from "./render/playfield";

/** 곡이 시작하기 전에 3, 2, 1을 세는 시간 */
const LEAD_IN_SEC = 3;
/** 일시정지를 풀고 실제로 재개하기까지 3, 2, 1을 세는 시간 */
const RESUME_COUNTDOWN_SEC = 3;
/** 마지막 판정 이펙트가 보이도록 결과 화면으로 넘어가기 전에 두는 시간 */
const OUTRO_SEC = 0.6;
const MAX_EVENTS = 24;
/** 재개한 뒤 놓친 롱노트 키를 다시 누를 수 있는 시간 */
const RESUME_GRACE_SEC = 0.8;

type ActiveRound = Round & {
  buffer: AudioBuffer;
  body: ChartBody;
  session: GameSession;
  barLines: readonly number[];
};

const NO_BAR_LINES: readonly number[] = [];

/** 오디오 시각, 판정 세션, 화면 상태를 잇는다. React 밖에서 한 판의 진행을 맡는다. */
class GameController {
  private readonly player = new AudioPlayer();
  readonly previewer = new Previewer(this.player);
  private round: ActiveRound | null = null;
  private frameId = 0;
  /** 로딩 중에 취소하면 이전 요청의 결과를 버린다. */
  private loadToken = 0;
  /** 재개 카운트다운을 시작한 시각(performance.now). 오디오 시계가 멈춰 있으므로 벽시계로 센다. */
  private resumeStartedAt = 0;

  /** 렌더러가 읽는 최근 판정과 레인별 누름 상태. 누름 상태는 일시정지와 재개 카운트다운 중에도 실제 키를 따라간다. */
  readonly events: GameEvent[] = [];
  readonly held: boolean[] = [false, false, false, false];
  /** 레인별로 마지막에 누르고 뗀 시각(performance.now) */
  readonly pressedAt: number[] = [-Infinity, -Infinity, -Infinity, -Infinity];
  readonly releasedAt: number[] = [-Infinity, -Infinity, -Infinity, -Infinity];

  /** 이번 판의 마디선 시각. 시간순이고 판마다 한 번만 구한다. */
  get barLines() {
    return this.round?.barLines ?? NO_BAR_LINES;
  }

  get session() {
    return this.round?.session ?? null;
  }

  /** 음원 기준 시각(초) */
  get songTime() {
    return this.round ? this.player.songTime : 0;
  }

  /** 오프셋을 적용한 시각. 노트 위치와 판정이 같은 값을 쓴다. */
  get chartTime() {
    return this.songTime - useSettingsStore.getState().offsetMs / 1000;
  }

  /** 시작이나 재개까지 남은 시간(초). 세고 있지 않으면 null. */
  get countdownSec() {
    if (!this.round) return null;
    const { isPaused, isResuming } = useGameStore.getState();
    if (isPaused && !isResuming) return null;
    const left = isResuming ? this.resumeLeftSec : Math.min(LEAD_IN_SEC, -this.songTime);
    return left > 0 ? left : null;
  }

  /** 음원과 노트, 플레이 화면이 모두 준비된 뒤에 시작하므로 소리가 화면보다 먼저 나지 않는다. */
  async start(loadScreen: () => Promise<void>) {
    const { screen, isLoading } = useGameStore.getState();
    if (isLoading || screen !== "select") return;
    // 여기서 정한 곡과 채보로 시작한다. 로딩하는 동안 목록이나 선택이 바뀌어도 따라가지 않는다.
    const { song, chart } = getSelection();
    if (!song || !chart) return;
    this.loadToken += 1;
    const token = this.loadToken;
    useGameStore.setState({ isLoading: true, error: null });
    this.previewer.stop();

    let message = "음원을 불러오지 못했습니다. 다시 시도하세요.";
    const loadScreenOrExplain = async () => {
      try {
        await loadScreen();
      } catch (error) {
        message = "플레이 화면을 불러오지 못했습니다. 다시 시도하세요.";
        throw error;
      }
    };

    try {
      this.player.unlock();
      const [buffer, body] = await Promise.all([
        this.player.load(song, chart),
        loadChartBody(chart),
        loadScreenOrExplain(),
      ]);
      if (token === this.loadToken) this.begin({ song, chart }, buffer, body);
    } catch (error) {
      if (token !== this.loadToken) return;
      console.warn(error);
      this.player.stop();
      // 사라진 곡은 목록에서 빼면서 따로 알린다.
      const isMissing = error instanceof SongMissingError;
      useGameStore.setState({ isLoading: false, error: isMissing ? null : message });
    }
  }

  restart() {
    if (!this.round) return;
    const { song, chart, buffer, body } = this.round;
    this.begin({ song, chart }, buffer, body);
  }

  /** 일시정지를 풀 때는 바로 재생하지 않고 카운트다운부터 센다. 세는 도중에 부르면 일시정지로 돌아간다. */
  togglePause() {
    const { isPaused, isResuming } = useGameStore.getState();
    if (!isPaused || isResuming) {
      this.pause();
      return;
    }
    this.resumeStartedAt = performance.now();
    useGameStore.setState({ isResuming: true });
  }

  pause() {
    const { screen, isPaused, isResuming } = useGameStore.getState();
    if (screen !== "play" || (isPaused && !isResuming)) return;
    this.player.pause();
    useGameStore.setState({ isPaused: true, isResuming: false });
  }

  /** 포커스를 잃으면 keyup을 받지 못하므로 멈추고, 누르던 키는 모두 뗀 것으로 본다. */
  blur() {
    this.pause();
    this.releaseAll();
  }

  /** 곡 선택으로 돌아간다. 로딩 중이면 취소한다. */
  exit() {
    this.loadToken += 1;
    cancelAnimationFrame(this.frameId);
    this.player.stop();
    this.round = null;
    this.releaseAll();
    useGameStore.setState({
      screen: "select",
      round: null,
      isPaused: false,
      isResuming: false,
      isLoading: false,
      result: null,
    });
  }

  press(lane: Lane) {
    const { screen, isPaused } = useGameStore.getState();
    if (screen !== "play" || !this.round) return;
    this.held[lane] = true;
    this.pressedAt[lane] = performance.now();
    if (isPaused) return;

    const { session } = this.round;
    // 맞힌 노트가 없는 입력에도 소리를 낸다. 유예 중인 롱노트를 다시 잡는 입력에는 내지 않는다.
    if (!session.holds[lane] && useSettingsStore.getState().hitSound) this.player.playTick();
    this.publish(session.press(lane, this.chartTime));
  }

  release(lane: Lane) {
    if (!this.held[lane]) return;
    this.clearKey(lane);
    // 일시정지와 재개 카운트다운 중에 뗀 키는 재개할 때 확인한다.
    if (!this.round || useGameStore.getState().isPaused) return;
    this.publish(this.round.session.release(lane, this.chartTime));
  }

  /** 삭제한 곡의 음원을 버린다. 진행 중인 판은 끝날 때까지 그대로다. */
  forgetSong(songId: string) {
    this.player.forget(songId);
  }

  dispose() {
    this.previewer.stop();
    this.exit();
    this.player.dispose();
  }

  private begin(round: Round, buffer: AudioBuffer, body: ChartBody) {
    cancelAnimationFrame(this.frameId);
    const { song, chart } = round;
    const timingPoints = resolveTimingPoints(body.timingPoints, song.bpm);
    this.round = {
      ...round,
      buffer,
      body,
      session: new GameSession(body.notes, timingPoints),
      barLines: barLineTimes(timingPoints, getDurationSec(song, chart)),
    };
    this.events.length = 0;
    this.releaseAll();
    this.pressedAt.fill(-Infinity);
    this.releasedAt.fill(-Infinity);
    this.player.play(buffer, LEAD_IN_SEC);
    useGameStore.setState({
      screen: "play",
      round,
      isLoading: false,
      isPaused: false,
      isResuming: false,
      stats: EMPTY_STATS,
      result: null,
    });
    this.frameId = requestAnimationFrame(this.tick);
    // 로딩하는 동안 탭이 숨겨졌으면 돌아올 때까지 멈춰 둔다.
    if (document.hidden) this.pause();
  }

  private get resumeLeftSec() {
    return RESUME_COUNTDOWN_SEC - (performance.now() - this.resumeStartedAt) / 1000;
  }

  /** 카운트다운이 끝났다. 곡 시각은 아직 멈춘 자리이므로 롱노트 유예도 여기부터 센다. */
  private resume() {
    this.resumeHolds();
    useGameStore.setState({ isPaused: false, isResuming: false });
    this.player.resume();
  }

  /** 누르던 롱노트마다 지금 키 상태를 확인한다. 누르고 있으면 그대로 잇고, 떨어져 있으면 유예를 준다. */
  private resumeHolds() {
    if (!this.round) return;
    const { session } = this.round;
    const time = this.chartTime;
    // 멈추기 직전에 끝난 롱노트를 먼저 정리한다. 누르고 있던 키가 다음 노트를 치지 않게 한다.
    this.publish(session.advance(time));
    for (const { lane } of LANES) {
      if (!session.holds[lane]) continue;
      this.publish(
        this.held[lane] ? session.press(lane, time) : session.loosen(lane, time, RESUME_GRACE_SEC),
      );
    }
  }

  private clearKey(lane: Lane) {
    this.held[lane] = false;
    this.releasedAt[lane] = performance.now();
  }

  /** 판정 없이 누름 상태만 비운다. */
  private releaseAll() {
    for (const { lane } of LANES) {
      if (this.held[lane]) this.clearKey(lane);
    }
  }

  private readonly tick = () => {
    if (!this.round) return;
    this.frameId = requestAnimationFrame(this.tick);
    const { isPaused, isResuming } = useGameStore.getState();
    if (isPaused) {
      if (isResuming && this.resumeLeftSec <= 0) this.resume();
      return;
    }

    const { session, buffer } = this.round;
    this.publish(session.advance(this.chartTime));
    if (session.isComplete && this.songTime >= buffer.duration + OUTRO_SEC) this.finish(this.round);
  };

  private publish(events: GameEvent[]) {
    if (!this.round || events.length === 0) return;
    this.events.push(...events);
    if (this.events.length > MAX_EVENTS) this.events.splice(0, this.events.length - MAX_EVENTS);
    useGameStore.setState({ stats: this.round.session.stats() });
  }

  private finish({ session, song, chart }: ActiveRound) {
    cancelAnimationFrame(this.frameId);
    this.player.stop();
    const result = session.result();
    const isNewRecord = useRecordStore.getState().submit(song, chart, result);
    useGameStore.setState({ screen: "result", result: { ...result, isNewRecord } });
  }
}

export const controller = new GameController();
