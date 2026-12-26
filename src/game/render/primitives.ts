import { Sprite, Text, Texture } from "pixi.js";
import { FONT_FAMILY } from "./playfield";

export function createRect(color: number, width: number, height: number) {
  const sprite = new Sprite({ texture: Texture.WHITE, tint: color, anchor: 0.5 });
  sprite.setSize(width, height);
  return sprite;
}

export function createText(
  text: string,
  fontSize: number,
  fill: number,
  fontWeight: "400" | "700" = "700",
  fontFamily = FONT_FAMILY,
) {
  return new Text({ text, anchor: 0.5, style: { fontFamily, fontSize, fontWeight, fill } });
}

/** 1에서 0으로 부드럽게 줄어든다. */
export function fadeOut(progress: number) {
  const t = Math.min(1, Math.max(0, progress));
  return 1 - t * t * (3 - 2 * t);
}

/** 0에서 1까지 올라갔다가 0으로 돌아온다. 올라갈 때가 더 빠르다. */
export function bounce(progress: number) {
  return progress <= 0 || progress >= 1 ? 0 : Math.sin(Math.PI * progress ** 0.6);
}
