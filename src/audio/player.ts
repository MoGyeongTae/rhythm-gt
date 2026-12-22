import type { AudioSource, Chart, Song } from "../charts/types";
import { masterGain, useSettingsStore } from "../store/settingsStore";
import { createTick, renderSynth } from "./synth";

/** currentTime과 추정 시각의 차이가 이보다 크면 보간을 버리고 바로 맞춘다. */
const RESYNC_SEC = 0.03;
/** 디코딩한 음원은 곡마다 수십 MB이므로 최근에 쓴 것만 남긴다. */
const MAX_CACHED_BUFFERS = 2;
const FADE_IN_SEC = 0.4;
const FADE_OUT_SEC = 0.8;
/** 음량을 바꿀 때 딸깍 소리가 나지 않도록 이 시상수로 옮겨 간다. */
const VOLUME_SMOOTHING_SEC = 0.02;
/** 이만큼 지나면 목표값에 거의 닿으므로 정확히 맞춘다. 0이 정확히 0이 되도록. */
const VOLUME_SETTLE_SEC = VOLUME_SMOOTHING_SEC * 6;

/** 음원을 구분하는 값. 같은 음원을 쓰는 채보끼리 같다. */
export function audioKey(song: Song, { id, audio }: Chart) {
  if (!audio) return JSON.stringify([song.id]);
  return JSON.stringify([song.id, audio.type === "blob" ? audio.id : id]);
}

/**
 * AudioContext 하나를 만들어 재사용하는 플레이어.
 * 컨텍스트는 사용자가 처음 재생할 때 만들고, 쉬는 동안 suspend하며, dispose에서 close한다.
 * 모든 소리는 컨텍스트마다 하나인 마스터 GainNode를 거쳐 나가며, 설정의 음량을 바로 따른다.
 */
export class AudioPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private unsubscribeVolume: (() => void) | null = null;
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
    this.source.connect(this.getOutput());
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
      gain.connect(this.getOutput());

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
    source.connect(this.getOutput());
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
    this.unsubscribeVolume?.();
    this.unsubscribeVolume = null;
    void this.context?.close();
    this.context = null;
    this.master = null;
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
      const context = new AudioContext();
      this.context = context;
      this.tick = createTick(context.sampleRate);
      this.master = context.createGain();
      this.master.gain.value = masterGain(useSettingsStore.getState());
      this.master.connect(context.destination);
      this.unsubscribeVolume = useSettingsStore.subscribe((state, prev) => {
        const gain = masterGain(state);
        if (gain !== masterGain(prev)) this.setMasterGain(gain);
      });
    }
    return this.context;
  }

  /** 소리를 내는 노드는 destination 대신 여기에 잇는다. */
  private getOutput() {
    this.getContext();
    return this.master!;
  }

  /**
   * 지연 없이 짧게 옮겨 가므로 출력 지연이나 곡 시각에는 영향이 없다.
   * 멈춘 컨텍스트는 시간이 흐르지 않으므로 바로 바꿔 두고, 재개하면 그 값으로 나온다.
   */
  private setMasterGain(gain: number) {
    const { context, master } = this;
    if (!context || !master) return;
    const param = master.gain;
    if (context.state !== "running") {
      param.cancelScheduledValues(0);
      param.value = gain;
      return;
    }
    const now = context.currentTime;
    // 램프 중간에 바뀌어도 지금 값에서 이어 가도록 붙잡는다. 지원하지 않는 브라우저는 지금 값으로 다시 시작한다.
    if (param.cancelAndHoldAtTime) {
      param.cancelAndHoldAtTime(now);
    } else {
      const current = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(current, now);
    }
    param.setTargetAtTime(gain, now, VOLUME_SMOOTHING_SEC);
    param.setValueAtTime(gain, now + VOLUME_SETTLE_SEC);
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
