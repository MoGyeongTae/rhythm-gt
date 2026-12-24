import type { Lane } from "../../charts/types";
import type { JudgmentKind } from "../engine/judgment";

export const COLOR = {
  background: 0x080914,
  lane: 0x05060e,
  /** 구분선, 마디선, 키캡 테두리 */
  line: 0x94a3ff,
  keycap: 0x12142a,
  /** 키캡을 받치는 기어 데크 */
  deck: 0x0b0c1c,
  text: 0xf4f6ff,
  cyan: 0x34c6da,
  pink: 0xde548e,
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

export const LANES: ReadonlyArray<{ lane: Lane; color: number }> = [
  { lane: 0, color: COLOR.cyan },
  { lane: 1, color: COLOR.pink },
  { lane: 2, color: COLOR.pink },
  { lane: 3, color: COLOR.cyan },
];

/** 스테이지 폭은 여기서만 정한다. 바꾸면 play.css의 화면 폭 분기점 세 개도 같은 만큼 옮긴다. */
export const STAGE_WIDTH = 448;
/** 바깥 레인의 이펙트가 잘리지 않도록 캔버스를 좌우로 더 넓힌 폭. 옆 패널의 최소 여백(24px)과 레인을 좌우로 옮길 때의 바깥 여백(48px)을 넘지 않는다. */
export const STAGE_BLEED = 24;
export const LANE_WIDTH = STAGE_WIDTH / LANES.length;
/** 텍스처와 가장자리가 픽셀에 맞도록 정수로 맞춘다. */
export const NOTE_WIDTH = Math.round(LANE_WIDTH * 0.84);
/** 설정에서 고르는 노트 두께. 높이는 짝수로 두어 중심을 맞춘 노트의 위아래가 픽셀에 맞게 한다. */
export const NOTE_SHAPES = {
  normal: { height: 18, radius: 3 },
  thick: { height: 28, radius: 5 },
} as const;
export type NoteThickness = keyof typeof NOTE_SHAPES;
export type NoteShape = (typeof NOTE_SHAPES)[NoteThickness];
/** 롱노트 몸통의 폭 */
export const BODY_WIDTH = Math.round(LANE_WIDTH * 0.66);
/** 판정선 위에 번지는 빛의 폭. 바깥 레인에서도 캔버스 끝에서 잘리지 않는다. */
export const GLOW_WIDTH = LANE_WIDTH + STAGE_BLEED * 2;
export const JUDGE_LINE_HEIGHT = 2;
export const KEYCAP_SIZE = 70;
/** 판정선 중앙에서 기어 데크 상단까지. 노트는 이 아래로 보이지 않는다. */
export const DECK_TOP = 30;
/** 판정선 중앙에서 키캡 중심까지 */
export const KEYCAP_Y = DECK_TOP + 10 + KEYCAP_SIZE / 2;
/** 판정선 중앙에서 기어 데크 하단까지. 키캡 아래로 기어 이름과 배속을 적는 띠가 있다. */
export const DECK_BOTTOM = KEYCAP_Y + KEYCAP_SIZE / 2 + 24;
/** 판정선을 지난 노트가 흐려지는 거리 */
export const PAST_FADE_DISTANCE = 132;

/** 기어 데크 아래에 언제나 남기는 여백 */
const MIN_DECK_MARGIN = 24;
/** 콤보와 카운트다운, 판정 문구가 판정선 위에 겹치지 않고 들어가는 가장 짧은 레인 */
const MIN_JUDGE_LINE_Y = 320;

/** 판정선 중앙의 y. 설정한 비율을 따르되, 화면이 낮으면 데크가 바닥을 넘지 않는 것을 가장 먼저 지킨다. */
export function judgeLineY(stageHeight: number, percent: number) {
  const lowest = stageHeight - MIN_DECK_MARGIN - DECK_BOTTOM;
  return Math.min(lowest, Math.max(MIN_JUDGE_LINE_Y, Math.round((stageHeight * percent) / 100)));
}

/** 기어 데크 아래 여백. 옆 패널의 아래 끝도 이 값으로 데크 하단에 맞춘다. */
export function deckMargin(stageHeight: number, percent: number) {
  return stageHeight - judgeLineY(stageHeight, percent) - DECK_BOTTOM;
}

/**
 * 배속 1.0x에서 노트가 BASE_TRAVEL_SEC 동안 움직이는 거리는 화면 높이에서 이 값을 뺀 길이다.
 * 판정선 위치와 상관없으므로, 같은 배속이면 판정선을 옮겨도 노트 간격과 px/s가 그대로다.
 * 레인이 짧아진 만큼 노트가 보이는 시간만 줄어든다.
 */
const SCROLL_DISTANCE_INSET = 132;
const BASE_TRAVEL_SEC = 2.4;

/** 배속을 반영한 노트 속도(px/s) */
export function scrollSpeed(stageHeight: number, speed: number) {
  return ((stageHeight - SCROLL_DISTANCE_INSET) * speed) / BASE_TRAVEL_SEC;
}

export function laneCenterX(lane: Lane) {
  return (lane + 0.5) * LANE_WIDTH;
}

/** 노트 중심의 y. noteTime과 songTime이 같으면 정확히 판정선 중앙이다. pxPerSec는 scrollSpeed로 구한다. */
export function noteCenterY(noteTime: number, songTime: number, lineY: number, pxPerSec: number) {
  return lineY - (noteTime - songTime) * pxPerSec;
}
