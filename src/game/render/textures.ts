import { CanvasSource, Color, Texture } from "pixi.js";
import { BODY_WIDTH, NOTE_WIDTH, type NoteShape } from "./playfield";
import {
  BODY_EDGE,
  BODY_HELD,
  BODY_IDLE,
  LINE_GLOW_HEIGHT,
  LINE_GLOW_STOPS,
  NOTE_GLOW_ALPHA,
  NOTE_GLOW_BLUR,
  NOTE_HIGHLIGHT_ALPHA,
  NOTE_HIGHLIGHT_HEIGHT,
  NOTE_SHADE_ALPHA,
  NOTE_SHEEN_ALPHA,
  TAIL_RADIUS,
  type BodyStyle,
  type Stops,
} from "./stageStyle";

/** 고해상도 화면에서도 흐려지지 않게 두 배로 그린다. */
const SCALE = 2;
/** 글로우가 잘리지 않게 노트 텍스처 가장자리에 두는 여백 */
const NOTE_GLOW = 6;
/** 몸통 꼬리 텍스처의 높이. 꼬리 끝선과 둥근 모서리가 들어간다. */
export const TAIL_HEIGHT = 12;
/** 링 텍스처의 반지름과 선 굵기 */
const RING_RADIUS = 64;
const RING_WIDTH = 3;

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

/** 흐림 없이 또렷한 원 */
function drawRing() {
  return drawTexture(RING_RADIUS * 2, RING_RADIUS * 2, (context) => {
    context.beginPath();
    context.arc(RING_RADIUS, RING_RADIUS, RING_RADIUS - RING_WIDTH / 2 - 0.5, 0, Math.PI * 2);
    context.lineWidth = RING_WIDTH;
    context.strokeStyle = "#fff";
    context.stroke();
  });
}

/** 글로우 여백이 사방으로 같아서 텍스처 중심이 곧 노트 중심이다. */
export function createNoteTexture(color: number, { height, radius }: NoteShape) {
  return drawTexture(NOTE_WIDTH + NOTE_GLOW * 2, height + NOTE_GLOW * 2, (context) => {
    context.beginPath();
    context.roundRect(NOTE_GLOW, NOTE_GLOW, NOTE_WIDTH, height, radius);
    context.fillStyle = new Color(color).toHex();
    context.shadowColor = new Color(color).setAlpha(NOTE_GLOW_ALPHA).toRgbaString();
    // shadowBlur는 context.scale의 영향을 받지 않는다.
    context.shadowBlur = NOTE_GLOW_BLUR * SCALE;
    context.fill();
    context.shadowColor = "transparent";
    context.clip();
    const shading = context.createLinearGradient(0, NOTE_GLOW, 0, NOTE_GLOW + height);
    shading.addColorStop(0, `rgba(255, 255, 255, ${NOTE_SHEEN_ALPHA})`);
    shading.addColorStop(0.5, "rgba(255, 255, 255, 0)");
    shading.addColorStop(0.5, "rgba(0, 0, 0, 0)");
    shading.addColorStop(1, `rgba(0, 0, 0, ${NOTE_SHADE_ALPHA})`);
    context.fillStyle = shading;
    context.fillRect(NOTE_GLOW, NOTE_GLOW, NOTE_WIDTH, height);
    context.fillStyle = `rgba(255, 255, 255, ${NOTE_HIGHLIGHT_ALPHA})`;
    context.fillRect(NOTE_GLOW, NOTE_GLOW, NOTE_WIDTH, NOTE_HIGHLIGHT_HEIGHT);
  });
}

/**
 * 롱노트 몸통의 세로 조각. 반투명한 면에 1px 테두리를 두른다.
 * 위아래로 늘여 쓰는 조각과, 위쪽을 닫는 꼬리 조각의 단면이 같아서 이어 붙여도 티가 나지 않는다.
 */
function createBodyTexture(hasTail: boolean, { fillAlpha, edgeAlpha }: BodyStyle) {
  return drawTexture(BODY_WIDTH, TAIL_HEIGHT, (context) => {
    // 바깥 상자에서 안쪽 상자를 뺀 테두리와 안쪽 면을 따로 칠해 반투명한 면이 겹치지 않게 한다.
    const addBox = (inset: number) => {
      const top = hasTail ? inset : -TAIL_HEIGHT;
      const radius = hasTail ? TAIL_RADIUS - inset : 0;
      context.roundRect(inset, top, BODY_WIDTH - inset * 2, TAIL_HEIGHT * 3, radius);
    };
    context.beginPath();
    addBox(0);
    addBox(BODY_EDGE);
    context.fillStyle = `rgba(255, 255, 255, ${edgeAlpha})`;
    context.fill("evenodd");
    context.beginPath();
    addBox(BODY_EDGE);
    context.fillStyle = `rgba(255, 255, 255, ${fillAlpha})`;
    context.fill();
  });
}

/** 흰색으로 그리고, 색은 스프라이트의 tint로 입힌다. */
export function createEffectTextures() {
  return {
    /** 아래로 갈수록 밝아지는 세로 그라데이션 */
    rise: drawLinear([[0, 0], [0.5, 0.18], [1, 1]], 128),
    /** 가운데가 밝은 가로 띠 */
    band: drawLinear(LINE_GLOW_STOPS, LINE_GLOW_HEIGHT),
    body: createBodyTexture(false, BODY_IDLE),
    tail: createBodyTexture(true, BODY_IDLE),
    heldBody: createBodyTexture(false, BODY_HELD),
    heldTail: createBodyTexture(true, BODY_HELD),
    ring: drawRing(),
  };
}

export type EffectTextures = ReturnType<typeof createEffectTextures>;
