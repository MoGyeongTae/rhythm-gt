import type { AudioSource, Chart, Song } from "../charts/types";
import { createTick, renderSynth } from "./synth";

/** currentTime과 추정 시각의 차이가 이보다 크면 보간을 버리고 바로 맞춘다. */
const RESYNC_SEC = 0.03;
/** 디코딩한 음원은 곡마다 수십 MB이므로 최근에 쓴 것만 남긴다. */
const MAX_CACHED_BUFFERS = 2;
const FADE_IN_SEC = 0.4;
const FADE_OUT_SEC = 0.8;

/** 음원을 구분하는 값. 같은 음원을 쓰는 채보끼리 같다. */
export function audioKey(song: Song, { id, audio }: Chart) {
  if (!audio) return JSON.stringify([song.id]);
  return JSON.stringify([song.id, audio.type === "blob" ? audio.id : id]);
}

/**
 * AudioContext 하나를 만들어 재사용하는 플레이어.
 * 컨텍스트는 사용자가 처음 재생할 때 만들고, 쉬는 동안 suspend하며, dispose에서 close한다.
 */
export class AudioPlayer {
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private tick: AudioBuffer | null = null;
  /** 아직 울리고 있는 타격음 */
  private readonly ticks = new Set<AudioBufferSourceNode>();
  /** 받는 중인 음원도 들어 있다. 오래전에 요청한 것부터 들어 있다. */
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();
  private startAt = 0;
  private anchor: { context: number; wall: number; raw: number } | null = null;

  /** 사용자 입력 이벤트 안에서 불러야 자동 재생 정책에 막히지 않는다. */
  unlock() {
    void this.getContext().resume();
  }

  /** 이미 받았거나 받는 중인 음원은 다시 만들지 않는다. 실패한 음원은 다음에 다시 시도한다. */
  async load(song: Song, chart: Chart): Promise<AudioBuffer> {
    const key = audioKey(song, chart);
    const buffer = this.buffers.get(key) ?? this.createBuffer(chart.audio ?? song.audio, song);
    this.remember(key, buffer);
    try {
      return await buffer;
    } catch (error) {
      if (this.buffers.get(key) === buffer) this.buffers.delete(key);
      throw error;
    }
  }

  /** 삭제한 곡의 음원을 캐시에서 버린다. */
  forget(songId: string) {
    for (const key of [...this.buffers.keys()]) {
      if (JSON.parse(key)[0] === songId) this.buffers.delete(key);
    }
  }

  /** leadInSec 뒤에 재생을 시작하고 그 시점을 곡 시각 0으로 삼는다. */
  play(buffer: AudioBuffer, leadInSec: number) {
    const context = this.getContext();
    this.stopSource();
    this.source = context.createBufferSource();
    this.source.buffer = buffer;
    this.source.connect(context.destination);
    this.startAt = context.currentTime + leadInSec;
    this.source.start(this.startAt);
    this.resume();
  }

  /**
   * 구간을 페이드와 함께 되풀이한다. 곡 시각은 건드리지 않고, play나 stop을 부르면 바로 끝난다.
   * onStart는 컨텍스트가 실제로 돌기 시작하면 한 번 부른다.
   */
  loop(buffer: AudioBuffer, clip: { startSec: number; durationSec: number }, onStart: () => void) {
    const context = this.getContext();
    this.stopSource();
    const fadeInSec = Math.min(FADE_IN_SEC, clip.durationSec / 3);
    const fadeOutSec = Math.min(FADE_OUT_SEC, clip.durationSec / 3);

    const playOnce = () => {
      const startAt = context.currentTime;
      const endAt = startAt + clip.durationSec;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, startAt);
      gain.gain.linearRampToValueAtTime(1, startAt + fadeInSec);
      gain.gain.setValueAtTime(1, endAt - fadeOutSec);
      gain.gain.linearRampToValueAtTime(0, endAt);
      gain.connect(context.destination);

      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.onended = () => {
        gain.disconnect();
        if (this.source === source) playOnce();
      };
      source.start(startAt, clip.startSec, clip.durationSec);
      this.source = source;
      return source;
    };

    const first = playOnce();
    void context.resume().then(() => {
      if (this.source === first) onStart();
    });
  }

  /**
   * 미리 만든 버퍼로 타격음을 바로 낸다.
   * 멈춘 컨텍스트에서 시작한 소리는 재개할 때 한꺼번에 나오므로 재생 중일 때만 낸다.
   */
  playTick() {
    if (!this.tick || this.context?.state !== "running") return;
    const source = this.context.createBufferSource();
    source.buffer = this.tick;
    source.connect(this.context.destination);
    source.onended = () => {
      source.disconnect();
      this.ticks.delete(source);
    };
    this.ticks.add(source);
    source.start();
  }

  /** 컨텍스트를 멈추면 소리와 currentTime이 함께 멈추므로 재개해도 싱크가 어긋나지 않는다. */
  pause() {
    this.stopTicks();
    void this.context?.suspend();
  }

  resume() {
    this.anchor = null;
    void this.context?.resume();
  }

  stop() {
    this.stopSource();
    this.pause();
  }

  dispose() {
    this.stopSource();
    this.stopTicks();
    void this.context?.close();
    this.context = null;
  }

  /**
   * 곡 시각(초). 리드인 동안은 음수다.
   * currentTime은 오디오 블록 단위로만 갱신되므로 그 사이를 벽시계로 보간해 노트가 떨리지 않게 한다.
   */
  get songTime() {
    if (!this.context) return 0;
    const raw = this.context.currentTime;
    if (this.context.state !== "running") {
      this.anchor = null;
      return raw - this.startAt;
    }

    const wall = performance.now() / 1000;
    const estimate = this.anchor ? this.anchor.context + (wall - this.anchor.wall) : raw;
    if (!this.anchor || Math.abs(estimate - raw) > RESYNC_SEC) {
      this.anchor = { context: raw, wall, raw };
      return raw - this.startAt;
    }
    if (raw === this.anchor.raw) return estimate - this.startAt;

    const corrected = estimate + (raw - estimate) * 0.1;
    this.anchor = { context: corrected, wall, raw };
    return corrected - this.startAt;
  }

  private getContext() {
    if (!this.context) {
      this.context = new AudioContext();
      this.tick = createTick(this.context.sampleRate);
    }
    return this.context;
  }

  /** 가장 최근에 쓴 것으로 올리고, 넘친 만큼 오래된 것부터 버린다. */
  private remember(key: string, buffer: Promise<AudioBuffer>) {
    this.buffers.delete(key);
    this.buffers.set(key, buffer);
    for (const oldest of this.buffers.keys()) {
      if (this.buffers.size <= MAX_CACHED_BUFFERS) break;
      this.buffers.delete(oldest);
    }
  }

  private async createBuffer(source: AudioSource, song: Song) {
    if (source.type === "synth") return renderSynth(source.score, song);
    // 받는 동안 dispose해도 컨텍스트를 새로 만들지 않도록 먼저 잡아 둔다.
    const context = this.getContext();
    const bytes =
      source.type === "file" ? await fetchBytes(source.url) : await (await source.load()).arrayBuffer();
    return context.decodeAudioData(bytes);
  }

  private stopTicks() {
    for (const source of this.ticks) {
      source.stop();
      source.disconnect();
    }
    this.ticks.clear();
  }

  private stopSource() {
    if (!this.source) return;
    this.source.stop();
    this.source.disconnect();
    this.source = null;
  }
}

async function fetchBytes(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`음원 요청 실패: ${url} (HTTP ${response.status})`);
  return response.arrayBuffer();
}
