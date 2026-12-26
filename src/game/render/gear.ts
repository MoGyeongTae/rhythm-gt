import { Container, Graphics, Sprite, type Text } from "pixi.js";
import { useSettingsStore } from "../../store/settingsStore";
import { controller } from "../controller";
import { formatKeyCode } from "../engine/laneKeys";
import {
  DECK_BOTTOM,
  DECK_TOP,
  JUDGE_LINE_HEIGHT,
  KEYCAP_SIZE,
  KEYCAP_Y,
  LANES,
  LANE_WIDTH,
  MONO_FONT_FAMILY,
  STAGE_WIDTH,
  laneCenterX,
} from "./playfield";
import { createRect, createText, fadeOut } from "./primitives";
import {
  COLOR,
  JUDGMENT_COLOR,
  LINE_GLOW_ALPHA,
  LINE_GLOW_HEIGHT,
  LINE_HALO_ALPHA,
  LINE_HALO_HEIGHT,
  type LaneStyle,
} from "./stageStyle";
import type { EffectTextures } from "./textures";

const KEYCAP_RADIUS = 3;
/** 키캡 아래 컬러 바의 좌우 여백 */
const KEYCAP_BAR_INSET = 6;
/** 키캡 글자의 최대 폭. Num0처럼 긴 이름은 여기에 맞춰 줄인다. */
const KEYCAP_LABEL_WIDTH = KEYCAP_SIZE - 14;
const KEYCAP_TRAVEL = 3;
const BEAM_HEIGHT = 420;
const BEAM_FADE_MS = 140;
const MISS_FLASH_SEC = 0.28;
/** 키캡 아래 띠에 적는 기어 이름과 배속의 중심 */
const DECK_LABEL_Y = DECK_BOTTOM - 11;
const DECK_LABEL_INSET = 14;

/** 키캡, 기어 데크, 키 빔, 판정선, 미스 플래시. 노트 위아래로 나뉘어 그려지므로 층을 따로 내놓는다. */
export class Gear {
  readonly beams: Sprite[];
  /** 키캡, 기어 데크 */
  readonly keyArea = new Container();
  /** 노트 위에 그리는 판정선 */
  readonly judgeLine = new Container();
  private readonly keycaps: Array<{ body: Container; light: Graphics; label: Text }>;
  /** 붉은 빛은 노트 아래, 판정선에 겹치는 띠는 판정선 위에 그린다. */
  private readonly missFlashes: Array<{ rise: Sprite; edge: Sprite }>;
  private readonly textures: EffectTextures;

  constructor(textures: EffectTextures) {
    this.textures = textures;
    this.beams = LANES.map(({ lane, color }) => {
      const beam = this.createRise(color, BEAM_HEIGHT);
      beam.blendMode = "add";
      beam.x = laneCenterX(lane);
      return beam;
    });
    const { laneKeys, speed } = useSettingsStore.getState();
    this.keycaps = LANES.map(({ lane, ...style }) =>
      this.createKeycap(laneCenterX(lane), style, formatKeyCode(laneKeys[lane])),
    );
    this.missFlashes = LANES.map(({ lane }) => {
      const rise = this.createRise(JUDGMENT_COLOR.miss, 110);
      const edge = createRect(JUDGMENT_COLOR.miss, LANE_WIDTH, 6);
      for (const part of [rise, edge]) part.x = laneCenterX(lane);
      return { rise, edge };
    });

    const glow = new Sprite({
      texture: this.textures.band,
      tint: COLOR.cobalt,
      anchor: 0.5,
      alpha: LINE_GLOW_ALPHA,
    });
    glow.blendMode = "add";
    glow.setSize(STAGE_WIDTH, LINE_GLOW_HEIGHT);
    const halo = createRect(COLOR.cobalt, STAGE_WIDTH, LINE_HALO_HEIGHT);
    halo.alpha = LINE_HALO_ALPHA;
    const line = createRect(COLOR.judgeLine, STAGE_WIDTH, JUDGE_LINE_HEIGHT);
    for (const part of [glow, halo, line]) part.x = STAGE_WIDTH / 2;

    this.keyArea.addChild(
      new Graphics()
        .rect(0, 0, STAGE_WIDTH, DECK_TOP)
        .fill(COLOR.lane)
        .stroke({ width: 1, color: COLOR.hairline, alignment: 1 }),
      ...createDeck(speed),
      ...this.keycaps.map(({ body }) => body),
      glow,
      ...this.missFlashes.map(({ rise }) => rise),
    );
    this.judgeLine.addChild(halo, line, ...this.missFlashes.map(({ edge }) => edge));
  }

  layout(lineY: number) {
    for (const beam of this.beams) beam.y = lineY;
    this.keyArea.y = lineY;
    this.judgeLine.y = lineY;
  }

  update(time: number) {
    this.updateKeys();
    this.updateMissFlashes(time);
  }

  /** 레인 폭을 채우고 아래로 갈수록 밝아지는 빛. 아래 끝이 y = 0이다. */
  private createRise(color: number, height: number) {
    const sprite = new Sprite({ texture: this.textures.rise, tint: color, anchor: { x: 0.5, y: 1 } });
    sprite.setSize(LANE_WIDTH, height);
    return sprite;
  }

  private createKeycap(x: number, { color, keyBar }: LaneStyle, text: string) {
    const half = KEYCAP_SIZE / 2;
    const cap = new Graphics()
      .roundRect(-half, -half, KEYCAP_SIZE, KEYCAP_SIZE, KEYCAP_RADIUS)
      .fill(COLOR.keycap)
      .stroke({ width: 1, color: COLOR.keycapBorder, alignment: 1 })
      .rect(-half + KEYCAP_BAR_INSET, half - 6, KEYCAP_SIZE - KEYCAP_BAR_INSET * 2, 2)
      .fill(keyBar);
    const light = new Graphics().roundRect(-half, -half, KEYCAP_SIZE, KEYCAP_SIZE, KEYCAP_RADIUS).fill(color);
    // 글자색은 tint로 바꾸므로 흰색으로 그려 둔다.
    const label = createText(text, 24, COLOR.white);
    label.scale.set(Math.min(1, KEYCAP_LABEL_WIDTH / label.width));
    const body = new Container({ x, y: KEYCAP_Y });
    body.addChild(cap, light, label);
    return { body, light, label };
  }

  private updateKeys() {
    const now = performance.now();
    for (const { lane, beamAlpha, pressedText } of LANES) {
      const light = controller.held[lane] ? 1 : fadeOut((now - controller.releasedAt[lane]) / BEAM_FADE_MS);
      this.beams[lane].alpha = light * beamAlpha;

      const keycap = this.keycaps[lane];
      keycap.body.y = KEYCAP_Y + KEYCAP_TRAVEL * light;
      keycap.light.alpha = light;
      keycap.label.tint = light > 0.5 ? pressedText : COLOR.keycapText;
    }
  }

  private updateMissFlashes(time: number) {
    const alphas = LANES.map(() => 0);
    for (const { kind, lane, at } of controller.events) {
      if (kind !== "miss") continue;
      const left = 1 - Math.max(0, time - at) / MISS_FLASH_SEC;
      if (left > 0) alphas[lane] = left;
    }
    this.missFlashes.forEach(({ rise, edge }, lane) => {
      rise.alpha = alphas[lane];
      edge.alpha = alphas[lane];
    });
  }
}

/** 키캡을 받치는 판. 직각 1px 테두리와 기어 이름, 배속만 둔다. */
function createDeck(speed: number) {
  const panel = new Graphics()
    .rect(0, DECK_TOP, STAGE_WIDTH, DECK_BOTTOM - DECK_TOP)
    .fill(COLOR.deck)
    .stroke({ width: 1, color: COLOR.hairline, alignment: 1 });

  const name = createText("4K GEAR", 11, COLOR.muted, "400", MONO_FONT_FAMILY);
  name.anchor.set(0, 0.5);
  name.position.set(DECK_LABEL_INSET, DECK_LABEL_Y);
  const speedLabel = createText(`${speed.toFixed(2)}x`, 11, COLOR.muted, "400", MONO_FONT_FAMILY);
  speedLabel.anchor.set(1, 0.5);
  speedLabel.position.set(STAGE_WIDTH - DECK_LABEL_INSET, DECK_LABEL_Y);
  for (const label of [name, speedLabel]) label.style.letterSpacing = 1;
  return [panel, name, speedLabel];
}
