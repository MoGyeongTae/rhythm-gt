import type { AudioSource, Chart, Song } from "../charts/types";
import { createTick, renderSynth } from "./synth";

/** currentTime과 추정 시각의 차이가 이보다 크면 보간을 버리고 바로 맞춘다. */
const RESYNC_SEC = 0.03;
/** 디코딩한 음원은 곡마다 수십 MB이므로 최근에 쓴 것만 남긴다. */
const MAX_CACHED_BUFFERS = 2;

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
  /** 오래전에 쓴 것부터 들어 있다. */
  private readonly buffers = new Map<string, AudioBuffer>();
  private startAt = 0;
  private anchor: { context: number; wall: number; raw: number } | null = null;

  /** 사용자 입력 이벤트 안에서 불러야 자동 재생 정책에 막히지 않는다. */
  unlock() {
    void this.getContext().resume();
  }

  /** 채보 전용 음원이 없으면 같은 곡의 채보끼리 버퍼를 함께 쓴다. */
  async load(song: Song, chart: Chart): Promise<AudioBuffer> {
    const key = JSON.stringify(chart.audio ? [song.id, chart.id] : [song.id]);
    const buffer = this.buffers.get(key) ?? (await this.createBuffer(chart.audio ?? song.audio, song));
    this.remember(key, buffer);
    return buffer;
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
  private remember(key: string, buffer: AudioBuffer) {
    this.buffers.delete(key);
    this.buffers.set(key, buffer);
    for (const oldest of this.buffers.keys()) {
      if (this.buffers.size <= MAX_CACHED_BUFFERS) break;
      this.buffers.delete(oldest);
    }
  }

  private async createBuffer(source: AudioSource, song: Song) {
    switch (source.type) {
      case "synth":
        return renderSynth(source.score, song);
      case "file":
        return this.decode(await fetchBytes(source.url));
      case "blob":
        return this.decode(await (await source.load()).arrayBuffer());
    }
  }

  private decode(bytes: ArrayBuffer) {
    return this.getContext().decodeAudioData(bytes);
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
