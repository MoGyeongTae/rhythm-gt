import { CanvasSource, Texture } from "pixi.js";
import { NOTE_HEIGHT, NOTE_WIDTH } from "./playfield";

/** 고해상도 화면에서도 흐려지지 않게 두 배로 그린다. */
const SCALE = 2;
const NOTE_GLOW = 12;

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
export function createNoteTexture(color: number) {
  const css = `#${color.toString(16).padStart(6, "0")}`;
  return drawTexture(NOTE_WIDTH + NOTE_GLOW * 2, NOTE_HEIGHT + NOTE_GLOW * 2, (context) => {
    context.beginPath();
    context.roundRect(NOTE_GLOW, NOTE_GLOW, NOTE_WIDTH, NOTE_HEIGHT, 3);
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

/** 흰색으로 그리고, 색은 스프라이트의 tint로 입힌다. */
export function createEffectTextures() {
  return {
    /** 아래로 갈수록 밝아지는 세로 그라데이션 */
    rise: drawLinear([[0, 0], [0.5, 0.18], [1, 1]], 128),
    /** 가운데가 밝은 가로 띠 */
    band: drawLinear([[0, 0], [0.3, 0.12], [0.5, 1], [0.7, 0.12], [1, 0]], 48),
    ring: drawRadial([[0, 0], [0.72, 0], [0.86, 0.3], [0.91, 1], [0.95, 0.9], [1, 0]], 64),
    glow: drawRadial([[0, 1], [0.25, 0.6], [0.6, 0.14], [1, 0]], 32),
  };
}

export type EffectTextures = ReturnType<typeof createEffectTextures>;
