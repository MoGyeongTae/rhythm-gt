import { CanvasSource, Texture } from "pixi.js";
import { BODY_WIDTH, NOTE_WIDTH, type NoteShape } from "./playfield";

/** 고해상도 화면에서도 흐려지지 않게 두 배로 그린다. */
const SCALE = 2;
const NOTE_GLOW = 12;
const BODY_GLOW = 6;
const BODY_FILL_ALPHA = 0.34;
const BODY_EDGE = 2;
/** 몸통 꼬리 텍스처의 높이. 꼬리 끝선과 둥근 모서리가 들어간다. */
export const TAIL_HEIGHT = 12;
const TAIL_RADIUS = 5;

type Stops = ReadonlyArray<[offset: number, alpha: number]>;

function drawTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D 캔버스를 만들 수 없습니다.");
  context.scale(SCALE, SCALE);
  draw(context);
  return new Texture({ source: new CanvasSource({ resource: canvas, resolution: SCALE }) });
}

function addStops(gradient: CanvasGradient, stops: Stops) {
  for (const [offset, alpha] of stops) gradient.addColorStop(offset, `rgba(255, 255, 255, ${alpha})`);
  return gradient;
}

function drawLinear(stops: Stops, height: number) {
  return drawTexture(4, height, (context) => {
    context.fillStyle = addStops(context.createLinearGradient(0, 0, 0, height), stops);
    context.fillRect(0, 0, 4, height);
  });
}

function drawRadial(stops: Stops, radius: number) {
  return drawTexture(radius * 2, radius * 2, (context) => {
    context.fillStyle = addStops(
      context.createRadialGradient(radius, radius, 0, radius, radius, radius),
      stops,
    );
    context.fillRect(0, 0, radius * 2, radius * 2);
  });
}

/** 글로우 여백이 사방으로 같아서 텍스처 중심이 곧 노트 중심이다. */
export function createNoteTexture(color: number, { height, radius }: NoteShape) {
  const css = `#${color.toString(16).padStart(6, "0")}`;
  return drawTexture(NOTE_WIDTH + NOTE_GLOW * 2, height + NOTE_GLOW * 2, (context) => {
    context.beginPath();
    context.roundRect(NOTE_GLOW, NOTE_GLOW, NOTE_WIDTH, height, radius);
    context.fillStyle = css;
    context.shadowColor = css;
    // shadowBlur는 context.scale의 영향을 받지 않는다.
    context.shadowBlur = NOTE_GLOW * SCALE * 0.8;
    context.fill();
    context.shadowColor = "transparent";
    context.clip();
    context.fillStyle = "rgba(255, 255, 255, 0.88)";
    context.fillRect(NOTE_GLOW, NOTE_GLOW, NOTE_WIDTH, 2);
  });
}

/**
 * 롱노트 몸통의 세로 조각. 반투명한 면의 좌우에 네온 엣지와 바깥 글로우를 둔다.
 * 위아래로 늘여 쓰는 조각과, 위쪽을 닫는 꼬리 조각의 단면이 같아서 이어 붙여도 티가 나지 않는다.
 */
function createBodyTexture(hasTail: boolean) {
  const width = BODY_WIDTH + BODY_GLOW * 2;
  return drawTexture(width, TAIL_HEIGHT, (context) => {
    const drawOutline = (inset: number) => {
      const top = hasTail ? inset : -TAIL_HEIGHT;
      context.beginPath();
      context.roundRect(
        BODY_GLOW + inset,
        top,
        BODY_WIDTH - inset * 2,
        TAIL_HEIGHT * 3,
        hasTail ? TAIL_RADIUS - inset : 0,
      );
    };
    drawOutline(0);
    context.fillStyle = `rgba(255, 255, 255, ${BODY_FILL_ALPHA})`;
    context.fill();
    drawOutline(BODY_EDGE / 2);
    context.lineWidth = BODY_EDGE;
    context.strokeStyle = "#fff";
    context.shadowColor = "#fff";
    context.shadowBlur = BODY_GLOW * SCALE * 0.7;
    context.stroke();
  });
}

/** 흰색으로 그리고, 색은 스프라이트의 tint로 입힌다. */
export function createEffectTextures() {
  return {
    /** 아래로 갈수록 밝아지는 세로 그라데이션 */
    rise: drawLinear([[0, 0], [0.5, 0.18], [1, 1]], 128),
    /** 가운데가 밝은 가로 띠 */
    band: drawLinear([[0, 0], [0.3, 0.12], [0.5, 1], [0.7, 0.12], [1, 0]], 48),
    body: createBodyTexture(false),
    tail: createBodyTexture(true),
    ring: drawRadial([[0, 0], [0.72, 0], [0.86, 0.3], [0.91, 1], [0.95, 0.9], [1, 0]], 64),
    glow: drawRadial([[0, 1], [0.25, 0.6], [0.6, 0.14], [1, 0]], 32),
  };
}

export type EffectTextures = ReturnType<typeof createEffectTextures>;
