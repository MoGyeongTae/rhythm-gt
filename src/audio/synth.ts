import type { Song, SynthScore, SynthTrack, SynthVoice } from "../charts/types";

const SAMPLE_RATE = 44100;
const PEAK = 0.85;
/** 가장 긴 여운(pad의 release)을 담을 길이 */
const MAX_TAIL_SEC = 0.4;

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteFrequency(name: string) {
  const match = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!match) throw new Error(`잘못된 음 이름: ${name}`);
  const accidental = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  const midi = SEMITONE[match[1]] + accidental + (Number(match[3]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}

type Hit = { step: number; length: number; token: string };

/** 트랙을 절대 스텝 단위의 음 목록으로 편다. */
function expandTrack(track: SynthTrack, stepsPerBar: number): Hit[] {
  const hits: Hit[] = [];
  track.sequence.forEach((name, bar) => {
    if (!name) return;
    const tokens = track.patterns[name]?.trim().split(/\s+/);
    if (tokens?.length !== stepsPerBar) {
      throw new Error(`${track.voice} 패턴 "${name}"은 ${stepsPerBar}스텝이어야 합니다.`);
    }
    let current: Hit | null = null;
    tokens.forEach((token, index) => {
      if (token === "-") {
        if (current) current.length += 1;
      } else if (token === ".") {
        current = null;
      } else {
        current = { step: bar * stepsPerBar + index, length: 1, token };
        hits.push(current);
      }
    });
  });
  return hits;
}

/** 매번 같은 소리가 나도록 시드를 고정한 노이즈 */
function createNoise() {
  const buffer = new AudioBuffer({ length: SAMPLE_RATE, sampleRate: SAMPLE_RATE });
  const data = buffer.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < data.length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    data[i] = seed / 0x80000000;
  }
  return buffer;
}

const TICK_SEC = 0.045;
const TICK_GAIN = 0.32;

/** 타격음. 높은 음에서 빠르게 떨어지는 짧은 소리에 첫 순간의 노이즈를 얹는다. */
export function createTick(sampleRate: number) {
  const buffer = new AudioBuffer({ length: Math.ceil(TICK_SEC * sampleRate), sampleRate });
  const data = buffer.getChannelData(0);
  const noise = createNoise().getChannelData(0);
  let phase = 0;
  for (let i = 0; i < data.length; i += 1) {
    const time = i / sampleRate;
    phase += (2 * Math.PI * (1500 + 1500 * Math.exp(-time / 0.006))) / sampleRate;
    const body = Math.sin(phase) * Math.exp(-time / 0.009);
    const click = noise[i] * Math.exp(-time / 0.0015) * 0.5;
    const attack = Math.min(1, time / 0.0004);
    data[i] = TICK_GAIN * attack * (body + click) * (1 - time / TICK_SEC);
  }
  return buffer;
}

type VoiceArgs = {
  ctx: BaseAudioContext;
  noise: AudioBuffer;
  duration: number;
  gain: number;
};

function createDecay({ ctx, gain }: VoiceArgs, decay: number) {
  const node = ctx.createGain();
  node.gain.setValueAtTime(gain, 0);
  node.gain.exponentialRampToValueAtTime(0.0001, decay);
  node.connect(ctx.destination);
  return node;
}

function playNoise(args: VoiceArgs, highpass: number, decay: number) {
  const source = args.ctx.createBufferSource();
  source.buffer = args.noise;
  const filter = args.ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = highpass;
  source.connect(filter).connect(createDecay(args, decay));
  source.start(0, 0, decay);
}

function playSweep(args: VoiceArgs, from: number, to: number, sweep: number, decay: number) {
  const osc = args.ctx.createOscillator();
  osc.frequency.setValueAtTime(from, 0);
  osc.frequency.exponentialRampToValueAtTime(to, sweep);
  osc.connect(createDecay(args, decay));
  osc.start();
  osc.stop(decay);
}

type ToneShape = {
  type: OscillatorType;
  detune: number[];
  attack: number;
  release: number;
  /** 지속 구간 끝에서 남는 음량 비율 */
  sustain: number;
  /** 저역 통과 필터의 시작과 끝 주파수 */
  cutoff: [number, number];
};

const TONES: Record<"bass" | "lead" | "pluck" | "pad", ToneShape> = {
  bass: { type: "sawtooth", detune: [0], attack: 0.004, release: 0.04, sustain: 0.6, cutoff: [1100, 260] },
  lead: { type: "sawtooth", detune: [-7, 7], attack: 0.004, release: 0.12, sustain: 0.55, cutoff: [5200, 1800] },
  pluck: { type: "square", detune: [0, 5], attack: 0.002, release: 0.09, sustain: 0.25, cutoff: [4800, 900] },
  pad: { type: "sawtooth", detune: [-9, 0, 9], attack: 0.12, release: 0.35, sustain: 0.9, cutoff: [900, 1300] },
};

function playTone({ ctx, duration, gain }: VoiceArgs, token: string, shape: ToneShape) {
  const names = token.split("+");
  const peak = gain / (names.length * shape.detune.length);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, 0);
  amp.gain.linearRampToValueAtTime(peak, shape.attack);
  amp.gain.linearRampToValueAtTime(peak * shape.sustain, duration);
  amp.gain.linearRampToValueAtTime(0, duration + shape.release);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 2;
  filter.frequency.setValueAtTime(shape.cutoff[0], 0);
  filter.frequency.exponentialRampToValueAtTime(shape.cutoff[1], duration);
  filter.connect(amp).connect(ctx.destination);

  for (const name of names) {
    for (const cents of shape.detune) {
      const osc = ctx.createOscillator();
      osc.type = shape.type;
      osc.frequency.value = noteFrequency(name);
      osc.detune.value = cents;
      osc.connect(filter);
      osc.start();
      osc.stop(duration + shape.release);
    }
  }
}

function playVoice(voice: SynthVoice, token: string, args: VoiceArgs) {
  switch (voice) {
    case "kick":
      playSweep(args, 165, 46, 0.09, 0.28);
      return;
    case "snare":
      playNoise(args, 1400, 0.17);
      playSweep({ ...args, gain: args.gain * 0.6 }, 240, 150, 0.06, 0.12);
      return;
    case "hat":
      playNoise(args, 8000, 0.05);
      return;
    case "openhat":
      playNoise(args, 7000, 0.2);
      return;
    default:
      playTone(args, token, TONES[voice]);
  }
}

/** 음 하나를 시각 0에서 시작하는 짧은 샘플로 렌더한다. */
async function renderHit(track: SynthTrack, hit: Hit, stepSec: number, noise: AudioBuffer) {
  const duration = hit.length * stepSec;
  const ctx = new OfflineAudioContext(1, Math.ceil((duration + MAX_TAIL_SEC) * SAMPLE_RATE), SAMPLE_RATE);
  playVoice(track.voice, hit.token, { ctx, noise, duration, gain: track.gain });
  return (await ctx.startRendering()).getChannelData(0);
}

/**
 * 악보를 AudioBuffer로 합성한다. 같은 소리는 한 번만 렌더해 여러 위치에 섞는다.
 * 스텝 n은 n × (60 / bpm / stepsPerBeat)초에 가장 가까운 샘플에서 시작한다.
 */
export async function renderSynth(
  score: SynthScore,
  { bpm, durationSec }: Pick<Song, "bpm" | "durationSec">,
): Promise<AudioBuffer> {
  const buffer = new AudioBuffer({
    length: Math.ceil(durationSec * SAMPLE_RATE),
    sampleRate: SAMPLE_RATE,
  });
  const mix = buffer.getChannelData(0);
  const noise = createNoise();
  const stepSec = 60 / bpm / score.stepsPerBeat;

  await Promise.all(
    score.tracks.map(async (track) => {
      const samples = new Map<string, Promise<Float32Array>>();
      for (const hit of expandTrack(track, score.stepsPerBar)) {
        const key = `${hit.token}/${hit.length}`;
        const sample = samples.get(key) ?? renderHit(track, hit, stepSec, noise);
        samples.set(key, sample);
        addSamples(mix, await sample, Math.round(hit.step * stepSec * SAMPLE_RATE));
      }
    }),
  );

  normalize(mix);
  return buffer;
}

function addSamples(target: Float32Array, source: Float32Array, offset: number) {
  const length = Math.min(source.length, target.length - offset);
  for (let i = 0; i < length; i += 1) target[offset + i] += source[i];
}

function normalize(data: Float32Array) {
  let peak = 0;
  for (const sample of data) peak = Math.max(peak, Math.abs(sample));
  if (peak === 0) return;
  const scale = PEAK / peak;
  for (let i = 0; i < data.length; i += 1) data[i] *= scale;
}

const CLICK_SEC = 0.06;
const CLICK_DECAY_SEC = 0.012;
const CLICK_GAIN = 0.6;

export type Click = { time: number; frequency: number };

/** 메트로놈 클릭을 정해진 시각에 넣은 버퍼. 첫 샘플부터 소리가 나서 클릭 시각이 곧 박자다. */
export function renderClicks(clicks: readonly Click[]) {
  const duration = Math.max(...clicks.map(({ time }) => time)) + CLICK_SEC;
  const buffer = new AudioBuffer({ length: Math.ceil(duration * SAMPLE_RATE), sampleRate: SAMPLE_RATE });
  const data = buffer.getChannelData(0);
  for (const { time, frequency } of clicks) {
    const start = Math.round(time * SAMPLE_RATE);
    for (let i = 0; i < CLICK_SEC * SAMPLE_RATE && start + i < data.length; i += 1) {
      const t = i / SAMPLE_RATE;
      const envelope = Math.exp(-t / CLICK_DECAY_SEC) * (1 - t / CLICK_SEC);
      data[start + i] = CLICK_GAIN * envelope * Math.sin(2 * Math.PI * frequency * t);
    }
  }
  return buffer;
}
