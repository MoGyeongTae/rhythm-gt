export type Lane = 0 | 1 | 2 | 3;

export type ChartNote = {
  time: number;
  lane: Lane;
  /** 누르고 있어야 하는 시간(초). 0보다 크면 롱노트이고, 단타에는 적지 않는다. */
  duration?: number;
};

/** time부터 한 박의 길이가 beatSec초다. */
export type TimingPoint = { time: number; beatSec: number };

type ChartInfo = {
  /** 곡 안에서 겹치지 않는 값. 기록 키에 들어가므로 바꾸지 않는다. */
  id: string;
  /** 화면에 보이는 난이도 이름 */
  name: string;
  level: number;
  /** 노트를 바꾸면 올린다. 버전이 다르면 최고 기록을 따로 저장한다. */
  version: number;
  /** 이 채보만 다른 음원을 쓸 때 적는다. 없으면 곡의 음원을 쓴다. */
  audio?: AudioSource;
  /** 채보 전용 음원의 길이와 미리듣기 시작(초). 없으면 곡의 값을 쓴다. */
  durationSec?: number;
  previewStartSec?: number;
};

/** 판을 시작할 때만 필요한 데이터 */
export type ChartBody = {
  notes: ChartNote[];
  /** 마디선과 롱노트 틱의 박자. 없으면 0초부터 끝까지 곡의 bpm을 쓴다. */
  timingPoints?: TimingPoint[];
};

/** 노트를 시작할 때 읽는 채보. 목록에는 노트 수만 있으면 된다. */
export type StoredChart = ChartInfo & { noteCount: number; loadBody: () => Promise<ChartBody> };

/** 내장 곡은 노트를 바로 갖고 있고, 저장한 곡은 나중에 읽는다. */
export type Chart = (ChartInfo & ChartBody) | StoredChart;

export function getNoteCount(chart: Chart) {
  return "notes" in chart ? chart.notes.length : chart.noteCount;
}

export async function loadChartBody(chart: Chart): Promise<ChartBody> {
  return "notes" in chart ? chart : chart.loadBody();
}

export function getDurationSec(song: Song, chart: Chart) {
  return chart.durationSec ?? song.durationSec;
}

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

export type AudioSource =
  | { type: "file"; url: string }
  | { type: "synth"; score: SynthScore }
  /** id는 곡 안에서 음원을 구분한다. */
  | { type: "blob"; id: string; load: () => Promise<Blob> };

export type Jacket =
  | { type: "preset"; preset: "rings" | "horizon" | "stairs" }
  | { type: "image"; url: string }
  /** 보일 때 읽는다. */
  | { type: "blob"; load: () => Promise<Blob> };

export type Song = {
  id: string;
  title: string;
  artist: string;
  /** 화면에 보이는 BPM. 변속은 채보의 timingPoints에 적는다. */
  bpm: number;
  durationSec: number;
  jacket: Jacket;
  audio: AudioSource;
  /** 곡 선택 화면에서 들려줄 구간의 시작(초). 없으면 처음부터 들려준다. */
  previewStartSec?: number;
  /** 들려줄 길이(초). 없으면 12초다. */
  previewDurationSec?: number;
  /** 사용자가 등록한 곡에만 있다. sizeBytes는 저장 공간에서 차지하는 크기다. */
  imported?: { sizeBytes: number };
  /** 화면에 보이는 순서 */
  charts: Chart[];
};
