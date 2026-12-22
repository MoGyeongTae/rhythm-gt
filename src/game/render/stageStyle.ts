/**
 * 노트와 판정선의 생김새. 플레이 화면(Pixi)과 설정 창의 노트 미리보기(DOM)가 함께 쓴다.
 * 설정 창이 Pixi를 불러오지 않도록 이 파일은 pixi.js를 import하지 않는다. 길이는 모두 스테이지 px다.
 */
export type Stops = ReadonlyArray<[offset: number, alpha: number]>;

export const SEPARATOR_ALPHA = 0.18;

/** 노트 바깥 글로우의 흐림 반경 */
export const NOTE_GLOW_BLUR = 9.6;
export const NOTE_GLOW_ALPHA = 0.4;
export const NOTE_HIGHLIGHT_HEIGHT = 2;
export const NOTE_HIGHLIGHT_ALPHA = 0.38;
/** 노트 몸체의 위쪽을 밝히고 아래쪽을 어둡게 하는 정도. 가운데는 레인 색 그대로다. */
export const NOTE_SHEEN_ALPHA = 0.1;
export const NOTE_SHADE_ALPHA = 0.14;

/** 누르지 않은 롱노트 몸통 전체의 알파 */
export const BODY_ALPHA = 0.8;
export const BODY_FILL_ALPHA = 0.28;
export const BODY_EDGE = 2;
export const BODY_GLOW_BLUR = 4.2;
export const BODY_GLOW_ALPHA = 0.55;
export const TAIL_RADIUS = 5;

/** 흰 판정선 뒤로 넓게 번지는 빛과, 바로 위아래에 붙는 띠 */
export const LINE_GLOW_HEIGHT = 48;
export const LINE_GLOW_ALPHA = 0.42;
export const LINE_GLOW_STOPS: Stops = [[0, 0], [0.3, 0.12], [0.5, 1], [0.7, 0.12], [1, 0]];
export const LINE_HALO_HEIGHT = 6;
export const LINE_HALO_ALPHA = 0.46;
