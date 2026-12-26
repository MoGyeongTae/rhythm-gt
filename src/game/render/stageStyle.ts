import type { JudgmentKind } from "../engine/judgment";

/**
 * 플레이 화면의 색과 노트, 판정선의 생김새. 스테이지(Pixi), HUD와 일시정지(CSS 변수), 설정 창의 노트 미리보기(DOM)가 함께 쓴다.
 * 설정 창이 Pixi를 불러오지 않도록 이 파일은 pixi.js를 import하지 않는다. 길이는 모두 스테이지 px다.
 */
export const COLOR = {
  background: 0x0c0e14,
  lane: 0x0a0c12,
  /** 레인과 기어 데크의 외곽선, 마디선 */
  hairline: 0x242a3a,
  white: 0xffffff,
  /** 키캡을 받치는 기어 데크와 일시정지 패널 */
  deck: 0x0f121a,
  keycap: 0x141824,
  keycapBorder: 0x262d40,
  keycapText: 0xdce2ee,
  text: 0xeef1f7,
  muted: 0x7c8599,
  /** 배경 이미지 위의 보조 글자. 가장 옅은 어둡기에서도 읽히도록 muted를 밝힌 색이다. */
  mutedOnImage: 0xaab3c5,
  /** 1·4레인 */
  snow: 0xe8edf5,
  /** 2·3레인, 진행 바, 강조 */
  cobalt: 0x3b6ff5,
  /** 흰 글자를 올리는 버튼. 메뉴의 강조색과 같다. */
  cobaltDeep: 0x2448c8,
  judgeLine: 0xdce6ff,
  fast: 0x6b96ff,
  slow: 0xd98254,
} as const;

export const JUDGMENT_COLOR: Record<JudgmentKind, number> = {
  perfect: 0x82a8ff,
  good: 0xd4a259,
  bad: 0xb87a58,
  miss: 0xe0444f,
};

/** 노트 위에 뜨는 카운트다운 글자의 외곽선과 그림자. 흰 노트와 겹쳐도 글자의 윤곽이 남는다. */
export const COUNTDOWN_OUTLINE = {
  color: COLOR.background,
  numberWidth: 8,
  readyWidth: 4,
  shadowBlur: 6,
  shadowAlpha: 0.6,
} as const;

export type LaneStyle = {
  color: number;
  /** 키 빔의 알파. 흰 레인은 같은 알파에서 훨씬 밝아 보여 더 낮춘다. */
  beamAlpha: number;
  /** 키캡 아래 띠 */
  keyBar: number;
  /** 누른 키캡의 글자 */
  pressedText: number;
};

export const SNOW_LANE: LaneStyle = {
  color: COLOR.snow,
  beamAlpha: 0.17,
  keyBar: COLOR.keycapText,
  pressedText: COLOR.background,
};

export const COBALT_LANE: LaneStyle = {
  color: COLOR.cobalt,
  beamAlpha: 0.4,
  keyBar: COLOR.cobalt,
  pressedText: COLOR.white,
};

/** CSS에 넣는 색 */
export function cssColor(color: number, alpha = 1) {
  return `rgb(${color >> 16} ${(color >> 8) & 0xff} ${color & 0xff} / ${alpha})`;
}

export type Stops = ReadonlyArray<[offset: number, alpha: number]>;

/** 레인 사이 흰 구분선 */
export const SEPARATOR_ALPHA = 0.06;

/** 노트 바깥에 아주 옅게 두는 빛의 흐림 반경 */
export const NOTE_GLOW_BLUR = 4;
export const NOTE_GLOW_ALPHA = 0.2;
export const NOTE_HIGHLIGHT_HEIGHT = 1;
export const NOTE_HIGHLIGHT_ALPHA = 0.5;
/** 노트 몸체의 위쪽을 밝히고 아래쪽을 어둡게 하는 정도. 가운데는 레인 색 그대로다. */
export const NOTE_SHEEN_ALPHA = 0.1;
export const NOTE_SHADE_ALPHA = 0.14;

/** 롱노트 몸통의 면과 테두리. 누르는 동안에는 면이 차오르고 테두리가 또렷해진다. */
export type BodyStyle = { fillAlpha: number; edgeAlpha: number };
export const BODY_IDLE: BodyStyle = { fillAlpha: 0.24, edgeAlpha: 0.7 };
export const BODY_HELD: BodyStyle = { fillAlpha: 0.4, edgeAlpha: 1 };
export const BODY_EDGE = 1;
export const TAIL_RADIUS = 2;

/** 판정선 뒤로 옅게 번지는 빛과, 바로 위아래에 붙는 띠. 띠는 흰 노트와 겹친 판정선의 윤곽이 된다. */
export const LINE_GLOW_HEIGHT = 28;
export const LINE_GLOW_ALPHA = 0.32;
export const LINE_GLOW_STOPS: Stops = [[0, 0], [0.3, 0.2], [0.5, 1], [0.7, 0.2], [1, 0]];
export const LINE_HALO_HEIGHT = 6;
export const LINE_HALO_ALPHA = 0.6;
