import type { Lane } from "../charts/types";

export const COLOR = {
  background: 0x101012,
  surface: 0x161619,
  text: 0xf2efe9,
  muted: 0x8a867e,
  accent: 0xe05a3a,
} as const;

export const FONT_FAMILY = [
  "Helvetica Neue",
  "Helvetica",
  "Arial",
  "Apple SD Gothic Neo",
  "Malgun Gothic",
  "sans-serif",
];

export const LANES: ReadonlyArray<{ lane: Lane; code: string; label: string; color: number }> = [
  { lane: 0, code: "KeyD", label: "D", color: COLOR.text },
  { lane: 1, code: "KeyF", label: "F", color: COLOR.accent },
  { lane: 2, code: "KeyJ", label: "J", color: COLOR.accent },
  { lane: 3, code: "KeyK", label: "K", color: COLOR.text },
];

export const STAGE_WIDTH = 400;
export const LANE_WIDTH = STAGE_WIDTH / LANES.length;
export const NOTE_WIDTH = LANE_WIDTH * 0.84;
export const NOTE_HEIGHT = 18;
export const JUDGE_LINE_HEIGHT = 2;
/** 판정선 중앙에서 화면 아래까지. 키캡이 들어간다. */
export const KEY_AREA_HEIGHT = 132;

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
