import type { CSSProperties } from "react";
import type { Lane } from "../../charts/types";
import {
  BODY_WIDTH,
  COLOR,
  JUDGE_LINE_HEIGHT,
  LANES,
  LANE_WIDTH,
  NOTE_SHAPES,
  NOTE_WIDTH,
  STAGE_WIDTH,
  laneCenterX,
  type NoteThickness,
} from "../../game/render/playfield";
import {
  BODY_ALPHA,
  BODY_EDGE,
  BODY_FILL_ALPHA,
  BODY_GLOW_ALPHA,
  BODY_GLOW_BLUR,
  LINE_GLOW_ALPHA,
  LINE_GLOW_HEIGHT,
  LINE_GLOW_STOPS,
  LINE_HALO_ALPHA,
  LINE_HALO_HEIGHT,
  NOTE_GLOW_ALPHA,
  NOTE_GLOW_BLUR,
  NOTE_HIGHLIGHT_ALPHA,
  NOTE_HIGHLIGHT_HEIGHT,
  NOTE_SHADE_ALPHA,
  NOTE_SHEEN_ALPHA,
  SEPARATOR_ALPHA,
  TAIL_RADIUS,
} from "../../game/render/stageStyle";

/** 보여 줄 노트. y는 판정선에서 위로 잰 노트 중심이고, endY가 있으면 롱노트다. */
const NOTES: ReadonlyArray<{ lane: Lane; y: number; endY?: number }> = [
  { lane: 0, y: 22 },
  { lane: 1, y: 41 },
  { lane: 2, y: 60 },
  { lane: 3, y: 22, endY: 76 },
];

/** 스테이지 px를 미리보기 크기로 줄인다. */
const px = (length: number) => `calc(${length} * var(--stage-px))`;

const rgb = (color: number, alpha = 1) =>
  `rgb(${color >> 16} ${(color >> 8) & 0xff} ${color & 0xff} / ${alpha})`;

/** 가로 중심이 x이고 아래 끝이 판정선에서 bottom만큼 위인 상자 */
const box = (x: number, bottom: number, width: number, height: number): CSSProperties => ({
  left: px(x - width / 2),
  bottom: px(bottom),
  width: px(width),
  height: px(height),
});

const lineBox = (height: number) => box(STAGE_WIDTH / 2, -height / 2, STAGE_WIDTH, height);

const NOTE_SHADING = [
  `linear-gradient(${rgb(0xffffff, NOTE_HIGHLIGHT_ALPHA)} ${px(NOTE_HIGHLIGHT_HEIGHT)}, transparent 0)`,
  `linear-gradient(${rgb(0xffffff, NOTE_SHEEN_ALPHA)}, ${rgb(0xffffff, 0)} 50%, ${rgb(0, 0)} 50%, ${rgb(0, NOTE_SHADE_ALPHA)})`,
].join(", ");

const LINE_GLOW = `linear-gradient(${LINE_GLOW_STOPS.map(
  ([offset, alpha]) => `${rgb(COLOR.cyan, alpha * LINE_GLOW_ALPHA)} ${offset * 100}%`,
).join(", ")})`;

function noteStyle(lane: Lane, y: number, thickness: NoteThickness): CSSProperties {
  const { height, radius } = NOTE_SHAPES[thickness];
  const { color } = LANES[lane];
  return {
    ...box(laneCenterX(lane), y - height / 2, NOTE_WIDTH, height),
    borderRadius: px(radius),
    background: `${NOTE_SHADING}, ${rgb(color)}`,
    boxShadow: `0 0 ${px(NOTE_GLOW_BLUR)} ${rgb(color, NOTE_GLOW_ALPHA)}`,
  };
}

/** 아래 끝의 테두리는 노트 머리에 가려진다. */
function bodyStyle(lane: Lane, y: number, endY: number): CSSProperties {
  const { color } = LANES[lane];
  const glow = rgb(color, BODY_GLOW_ALPHA);
  return {
    ...box(laneCenterX(lane), y, BODY_WIDTH, endY - y),
    borderRadius: `${px(TAIL_RADIUS)} ${px(TAIL_RADIUS)} 0 0`,
    background: rgb(color, BODY_FILL_ALPHA),
    boxShadow: [
      `inset 0 0 0 ${px(BODY_EDGE)} ${rgb(color)}`,
      `inset 0 0 ${px(BODY_GLOW_BLUR)} ${px(BODY_EDGE)} ${glow}`,
      `0 0 ${px(BODY_GLOW_BLUR)} ${glow}`,
    ].join(", "),
    opacity: BODY_ALPHA,
  };
}

/**
 * 고른 두께의 노트를 플레이 화면과 같은 비율과 색으로 보여 준다. 설정 창에 캔버스를 띄우지 않도록 DOM으로 그린다.
 * 고른 값은 라디오 버튼이 이미 읽어 주므로 스크린 리더에는 숨긴다.
 */
export function NotePreview({ thickness }: { thickness: NoteThickness }) {
  return (
    <div className="note-preview" style={{ background: rgb(COLOR.background) }} aria-hidden="true">
      <div className="note-preview-stage" style={{ "--stage-width": STAGE_WIDTH } as CSSProperties}>
        <i className="note-preview-lanes" style={{ background: rgb(COLOR.lane) }} />
        {Array.from({ length: LANES.length + 1 }, (_, i) => (
          <i
            key={i}
            className="note-preview-separator"
            style={{ left: `min(${px(i * LANE_WIDTH)}, 100% - 1px)`, background: rgb(COLOR.line, SEPARATOR_ALPHA) }}
          />
        ))}
        <i style={{ ...lineBox(LINE_GLOW_HEIGHT), background: LINE_GLOW }} />
        {NOTES.map(({ lane, y, endY }) => (
          <span key={lane}>
            {endY !== undefined && <i style={bodyStyle(lane, y, endY)} />}
            <i className="note-preview-note" style={noteStyle(lane, y, thickness)} />
          </span>
        ))}
        <i style={{ ...lineBox(LINE_HALO_HEIGHT), background: rgb(COLOR.cyan, LINE_HALO_ALPHA) }} />
        <i style={{ ...lineBox(JUDGE_LINE_HEIGHT), background: "#fff" }} />
      </div>
    </div>
  );
}
