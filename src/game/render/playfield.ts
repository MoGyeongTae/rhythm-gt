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

export const LANES: ReadonlyArray<{ lane: Lane; color: number }> = [
  { lane: 0, color: COLOR.cyan },
  { lane: 1, color: COLOR.pink },
  { lane: 2, color: COLOR.pink },
  { lane: 3, color: COLOR.cyan },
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
export const KEYCAP_SIZE = 64;
/** 판정선 중앙에서 기어 데크 상단까지. 노트는 이 아래로 보이지 않는다. */
export const DECK_TOP = 30;
/** 판정선 중앙에서 키캡 중심까지 */
export const KEYCAP_Y = 72;
/** 판정선 중앙에서 기어 데크 하단까지. 키캡 아래로 기어 이름과 배속을 적는 띠가 있다. */
export const DECK_BOTTOM = 128;
/** 판정선을 지난 노트가 흐려지는 거리 */
export const PAST_FADE_DISTANCE = 132;

/** 기어 데크 아래 여백. 화면 높이에 비례하되 너무 작거나 크지 않게 묶는다. play.css의 하단 여백과 같은 식이다. */
export function deckMargin(stageHeight: number) {
  return Math.round(Math.min(140, Math.max(48, stageHeight * 0.115)));
}

export function judgeLineY(stageHeight: number) {
  return stageHeight - deckMargin(stageHeight) - DECK_BOTTOM;
}

/**
 * 배속 1.0x에서 노트가 BASE_TRAVEL_SEC 동안 움직이는 거리는 화면 높이에서 이 값을 뺀 길이다.
 * 판정선을 올리기 전의 레인 길이와 같아서, 같은 배속이면 화면 높이마다 예전과 같은 px/s로 내려온다.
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
