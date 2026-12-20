import { AudioPlayer } from "../audio/player";
import { SONGS } from "../charts/catalog";
import type { Difficulty, Lane, Song } from "../charts/types";
import { EMPTY_STATS, useGameStore } from "../store/gameStore";
import { useRecordStore } from "../store/recordStore";
import { useSettingsStore } from "../store/settingsStore";
import { GameSession, type JudgmentEvent } from "./engine";
import { LANES } from "./playfield";

const LEAD_IN_SEC = 1.5;
/** 마지막 판정 이펙트가 보이도록 결과 화면으로 넘어가기 전에 두는 시간 */
const OUTRO_SEC = 0.6;
const MAX_EVENTS = 16;

type Round = {
  song: Song;
  difficulty: Difficulty;
  buffer: AudioBuffer;
  session: GameSession;
};

/** 오디오 시각, 판정 세션, 화면 상태를 잇는다. React 밖에서 한 판의 진행을 맡는다. */
class GameController {
  private readonly player = new AudioPlayer();
  private round: Round | null = null;
  private frameId = 0;
  /** 로딩 중에 취소하면 이전 요청의 결과를 버린다. */
  private loadToken = 0;

  /** 렌더러가 읽는 최근 판정과 레인별 누름 상태 */
  readonly events: JudgmentEvent[] = [];
  readonly held: boolean[] = [false, false, false, false];
  /** 레인별로 마지막에 누르고 뗀 시각(performance.now) */
  readonly pressedAt: number[] = [-Infinity, -Infinity, -Infinity, -Infinity];
  readonly releasedAt: number[] = [-Infinity, -Infinity, -Infinity, -Infinity];

  get song() {
    return this.round?.song ?? null;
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

  async start() {
    const { screen, songIndex, difficulty, isLoading } = useGameStore.getState();
    if (isLoading || screen !== "select") return;
    const song = SONGS[songIndex];
    this.loadToken += 1;
    const token = this.loadToken;
    useGameStore.setState({ isLoading: true, error: null });

    try {
      this.player.unlock();
      const buffer = await this.player.load(song);
      if (token === this.loadToken) this.begin(song, difficulty, buffer);
    } catch (error) {
      if (token !== this.loadToken) return;
      console.warn(error);
      this.player.stop();
      useGameStore.setState({
        isLoading: false,
        error: "음원을 불러오지 못했습니다. 다시 시도하세요.",
      });
    }
  }

  restart() {
    if (!this.round) return;
    const { song, difficulty, buffer } = this.round;
    this.begin(song, difficulty, buffer);
  }

  togglePause() {
    if (!useGameStore.getState().isPaused) {
      this.pause();
      return;
    }
    useGameStore.setState({ isPaused: false });
    this.player.resume();
  }

  pause() {
    const { screen, isPaused } = useGameStore.getState();
    if (screen !== "play" || isPaused) return;
    this.releaseAll();
    this.player.pause();
    useGameStore.setState({ isPaused: true });
  }

  /** 곡 선택으로 돌아간다. 로딩 중이면 취소한다. */
  exit() {
    this.loadToken += 1;
    cancelAnimationFrame(this.frameId);
    this.player.stop();
    this.round = null;
    this.releaseAll();
    useGameStore.setState({ screen: "select", isPaused: false, isLoading: false, result: null });
  }

  press(lane: Lane) {
    const { screen, isPaused } = useGameStore.getState();
    if (screen !== "play" || isPaused || !this.round) return;
    this.held[lane] = true;
    this.pressedAt[lane] = performance.now();
    // 맞힌 노트가 없는 입력에도 소리를 낸다.
    if (useSettingsStore.getState().hitSound) this.player.playTick();

    const time = this.chartTime;
    const missed = this.round.session.advance(time);
    const hit = this.round.session.press(lane, time);
    this.publish(hit ? [...missed, hit] : missed);
  }

  release(lane: Lane) {
    if (!this.held[lane]) return;
    this.releasedAt[lane] = performance.now();
    this.held[lane] = false;
  }

  releaseAll() {
    for (const { lane } of LANES) this.release(lane);
  }

  dispose() {
    this.exit();
    this.player.dispose();
  }

  private begin(song: Song, difficulty: Difficulty, buffer: AudioBuffer) {
    cancelAnimationFrame(this.frameId);
    const session = new GameSession(song.difficulties[difficulty].notes);
    this.round = { song, difficulty, buffer, session };
    this.events.length = 0;
    this.releaseAll();
    this.pressedAt.fill(-Infinity);
    this.releasedAt.fill(-Infinity);
    this.player.play(buffer, LEAD_IN_SEC);
    useGameStore.setState({
      screen: "play",
      isLoading: false,
      isPaused: false,
      stats: EMPTY_STATS,
      result: null,
    });
    this.frameId = requestAnimationFrame(this.tick);
    // 로딩하는 동안 탭이 숨겨졌으면 돌아올 때까지 멈춰 둔다.
    if (document.hidden) this.pause();
  }

  private readonly tick = () => {
    if (!this.round) return;
    this.frameId = requestAnimationFrame(this.tick);
    if (useGameStore.getState().isPaused) return;

    const { session, buffer } = this.round;
    this.publish(session.advance(this.chartTime));
    if (session.isComplete && this.songTime >= buffer.duration + OUTRO_SEC) this.finish(this.round);
  };

  private publish(events: JudgmentEvent[]) {
    if (!this.round || events.length === 0) return;
    this.events.push(...events);
    if (this.events.length > MAX_EVENTS) this.events.splice(0, this.events.length - MAX_EVENTS);
    useGameStore.setState({ stats: this.round.session.stats() });
  }

  private finish({ session, song, difficulty }: Round) {
    cancelAnimationFrame(this.frameId);
    this.player.stop();
    const result = session.result();
    const isNewRecord = useRecordStore.getState().submit(song.id, difficulty, result);
    useGameStore.setState({ screen: "result", result: { ...result, isNewRecord } });
  }
}

export const controller = new GameController();
