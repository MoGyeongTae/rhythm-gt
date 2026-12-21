export type Lane = 0 | 1 | 2 | 3;
export type Difficulty = "NORMAL" | "HARD";

export type ChartNote = {
  time: number;
  lane: Lane;
  /** 누르고 있어야 하는 시간(초). 없거나 0이면 단타, 0보다 크면 롱노트다. */
  duration?: number;
};

export type Chart = {
  level: number;
  /** 노트를 바꾸면 올린다. 버전이 다르면 최고 기록을 따로 저장한다. */
  version: number;
  notes: ChartNote[];
};

export type SynthVoice = "kick" | "snare" | "hat" | "openhat" | "bass" | "lead" | "pluck" | "pad";

export type SynthTrack = {
  voice: SynthVoice;
  gain: number;
  /**
   * 이름 붙인 한 마디 패턴. 공백으로 나눈 토큰 하나가 한 스텝이다.
   * 드럼은 `x`, 음정 악기는 `C4`나 화음 `A3+C4+E4`, `-`는 앞 음 유지, `.`은 쉼표.
   */
  patterns: Record<string, string>;
  /** 마디별 패턴 이름. 빈 문자열이면 쉰다. */
  sequence: string[];
};

export type SynthScore = {
  stepsPerBeat: number;
  stepsPerBar: number;
  tracks: SynthTrack[];
};

export type AudioSource = { type: "file"; url: string } | { type: "synth"; score: SynthScore };

export type Song = {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  durationSec: number;
  jacket: "rings" | "horizon" | "stairs";
  audio: AudioSource;
  difficulties: Record<Difficulty, Chart>;
};
