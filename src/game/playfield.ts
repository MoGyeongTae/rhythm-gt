import type { Lane } from "../charts/types";
import type { JudgmentKind } from "./judgment";

export const COLOR = {
  background: 0x080914,
  lane: 0x05060e,
  /** 구분선, 마디선, 키캡 테두리 */
  line: 0x94a3ff,
  keycap: 0x12142a,
  text: 0xf4f6ff,
  cyan: 0x38e8ff,
  pink: 0xff4d9d,
  miss: 0xef4444,
  fast: 0x60a5fa,
  slow: 0xfb923c,
} as const;

export const JUDGMENT_COLOR: Record<JudgmentKind, number> = {
  perfect: 0x8df3ff,
  good: 0xfbbf24,
  bad: 0x8490ab,
  miss: COLOR.miss,
};

export const FONT_FAMILY = [
  "Helvetica Neue",
  "Helvetica",
  "Arial",
  "Apple SD Gothic Neo",
  "Malgun Gothic",
  "sans-serif",
];

export const LANES: ReadonlyArray<{ lane: Lane; code: string; label: string; color: number }> = [
  { lane: 0, code: "KeyD", label: "D", color: COLOR.cyan },
  { lane: 1, code: "KeyF", label: "F", color: COLOR.pink },
  { lane: 2, code: "KeyJ", label: "J", color: COLOR.pink },
  { lane: 3, code: "KeyK", label: "K", color: COLOR.cyan },
];

export const STAGE_WIDTH = 400;
/** 바깥 레인의 이펙트가 잘리지 않도록 캔버스를 좌우로 더 넓힌 폭. 옆 패널의 최소 여백(24px)을 넘지 않는다. */
export const STAGE_BLEED = 24;
export const LANE_WIDTH = STAGE_WIDTH / LANES.length;
export const NOTE_WIDTH = LANE_WIDTH * 0.84;
export const NOTE_HEIGHT = 18;
/** 롱노트 몸통의 폭 */
export const BODY_WIDTH = LANE_WIDTH * 0.66;
export const JUDGE_LINE_HEIGHT = 2;
/** 판정선 중앙에서 화면 아래까지. 키캡이 들어간다. */
export const KEY_AREA_HEIGHT = 132;
export const KEYCAP_SIZE = 64;
/** 판정선 중앙에서 키캡 중심까지 */
export const KEYCAP_Y = KEY_AREA_HEIGHT / 2 + 6;
/** 판정선 중앙에서 키캡 상단까지. 노트는 이 아래로 보이지 않는다. */
export const KEYCAP_TOP = KEYCAP_Y - KEYCAP_SIZE / 2;

/** 마디선 간격(박) */
export const BAR_LINE_BEATS = 2;

/** 배속 1.0x에서 노트가 화면 위 끝부터 판정선까지 내려오는 시간(초) */
const BASE_TRAVEL_SEC = 2.4;

export function laneFromCode(code: string): Lane | null {
  return LANES.find((item) => item.code === code)?.lane ?? null;
}

export function laneCenterX(lane: Lane) {
  return (lane + 0.5) * LANE_WIDTH;
}

export function judgeLineY(stageHeight: number) {
  return stageHeight - KEY_AREA_HEIGHT;
}

/** 노트 중심의 y. noteTime과 songTime이 같으면 정확히 판정선 중앙이다. */
export function noteCenterY(noteTime: number, songTime: number, lineY: number, speed: number) {
  return lineY - (noteTime - songTime) * ((lineY * speed) / BASE_TRAVEL_SEC);
}
