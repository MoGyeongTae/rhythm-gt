import { Container, Graphics, Sprite, type Text } from "pixi.js";
import { useSettingsStore } from "../../store/settingsStore";
import { controller } from "../controller";
import { formatKeyCode } from "../engine/laneKeys";
import {
  COLOR,
  DECK_BOTTOM,
  DECK_TOP,
  JUDGE_LINE_HEIGHT,
  KEYCAP_SIZE,
  KEYCAP_Y,
  LANES,
  LANE_WIDTH,
  NOTE_WIDTH,
  STAGE_WIDTH,
  laneCenterX,
  type NoteShape,
} from "./playfield";
import { bounce, createRect, createText, fadeOut } from "./primitives";
import type { EffectTextures } from "./textures";

const KEYCAP_RADIUS = 6;
/** 키캡 글자의 최대 폭. Num0처럼 긴 이름은 여기에 맞춰 줄인다. */
const KEYCAP_LABEL_WIDTH = KEYCAP_SIZE - 14;
const KEYCAP_TRAVEL = 3;
const BEAM_HEIGHT = 420;
const BEAM_ALPHA = 0.5;
const BEAM_FADE_MS = 140;
const RECOIL_MS = 130;
const RECOIL_SCALE = 0.07;
const MISS_FLASH_SEC = 0.28;
const DECK_RADIUS = 8;
/** 키캡 아래 띠에 적는 기어 이름과 배속의 중심 */
const DECK_LABEL_Y = DECK_BOTTOM - 11;
const DECK_LABEL_INSET = 14;
const DECK_LABEL_ALPHA = 0.45;

/** 리셉터, 키캡, 기어 데크, 키 빔, 판정선, 미스 플래시. 노트 위아래로 나뉘어 그려지므로 층을 따로 내놓는다. */
export class Gear {
  readonly beams: Sprite[];
  /** 리셉터, 키캡, 기어 데크 */
  readonly keyArea = new Container();
  /** 노트 위에 그리는 판정선 */
  readonly judgeLine = new Container();
  private readonly receptors: Array<{ body: Container; light: Graphics }>;
  private readonly keycaps: Array<{ body: Container; light: Graphics; label: Text }>;
  /** 붉은 빛은 노트 아래, 판정선에 겹치는 띠는 판정선 위에 그린다. */
  private readonly missFlashes: Array<{ rise: Sprite; edge: Sprite }>;
  private readonly textures: EffectTextures;

  constructor(textures: EffectTextures, noteShape: NoteShape) {
    this.textures = textures;
    this.beams = LANES.map(({ lane, color }) => {
      const beam = this.createRise(color, BEAM_HEIGHT);
      beam.blendMode = "add";
      beam.x = laneCenterX(lane);
      return beam;
    });
    this.receptors = LANES.map(({ lane, color }) => this.createReceptor(laneCenterX(lane), color, noteShape));
    const { laneKeys, speed } = useSettingsStore.getState();
    this.keycaps = LANES.map(({ lane, color }) =>
      this.createKeycap(laneCenterX(lane), color, formatKeyCode(laneKeys[lane])),
    );
    this.missFlashes = LANES.map(({ lane }) => {
      const rise = this.createRise(COLOR.miss, 110);
      const edge = createRect(COLOR.miss, LANE_WIDTH, 6);
      for (const part of [rise, edge]) part.x = laneCenterX(lane);
      return { rise, edge };
    });

    const glow = new Sprite({ texture: this.textures.band, tint: COLOR.cyan, anchor: 0.5, alpha: 0.5 });
    glow.blendMode = "add";
    glow.setSize(STAGE_WIDTH, 48);
    const halo = createRect(COLOR.cyan, STAGE_WIDTH, JUDGE_LINE_HEIGHT + 4);
    halo.alpha = 0.55;
    const line = createRect(0xffffff, STAGE_WIDTH, JUDGE_LINE_HEIGHT);
    for (const part of [glow, halo, line]) part.x = STAGE_WIDTH / 2;

    this.keyArea.addChild(
      new Graphics().rect(0, 0, STAGE_WIDTH, DECK_TOP).fill(COLOR.background),
      ...createDeck(speed),
      ...this.keycaps.map(({ body }) => body),
      glow,
      ...this.receptors.map(({ body }) => body),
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

  /** 노트보다 사방으로 조금 크고 중심이 같아, 정시에 온 노트가 안에 꼭 맞게 들어온다. */
  private createReceptor(x: number, color: number, noteShape: NoteShape) {
    const width = NOTE_WIDTH + 6;
    const height = noteShape.height + 8;
    const radius = noteShape.radius + 2;
    const slot = new Graphics()
      .roundRect(-width / 2, -height / 2, width, height, radius)
      .fill({ color: COLOR.lane, alpha: 0.6 })
      .stroke({ width: 1.5, color, alpha: 0.55 });
    const light = new Graphics()
      .roundRect(-width / 2, -height / 2, width, height, radius)
      .fill({ color, alpha: 0.55 })
      .stroke({ width: 2, color });
    const body = new Container({ x });
    body.addChild(slot, light);
    return { body, light };
  }

  private createKeycap(x: number, color: number, text: string) {
    const half = KEYCAP_SIZE / 2;
    const cap = new Graphics()
      .roundRect(-half, -half, KEYCAP_SIZE, KEYCAP_SIZE, KEYCAP_RADIUS)
      .fill(COLOR.keycap)
      .stroke({ width: 1, color: COLOR.line, alpha: 0.4, alignment: 1 })
      .rect(-half + KEYCAP_RADIUS, half - 4, KEYCAP_SIZE - KEYCAP_RADIUS * 2, 2)
      .fill({ color, alpha: 0.8 });
    const light = new Graphics().roundRect(-half, -half, KEYCAP_SIZE, KEYCAP_SIZE, KEYCAP_RADIUS).fill(color);
    // 글자색은 tint로 바꾸므로 흰색으로 그려 둔다.
    const label = createText(text, 24, 0xffffff);
    label.scale.set(Math.min(1, KEYCAP_LABEL_WIDTH / label.width));
    const body = new Container({ x, y: KEYCAP_Y });
    body.addChild(cap, light, label);
    return { body, light, label };
  }

  private updateKeys() {
    const now = performance.now();
    for (const { lane } of LANES) {
      const light = controller.held[lane] ? 1 : fadeOut((now - controller.releasedAt[lane]) / BEAM_FADE_MS);
      this.beams[lane].alpha = light * BEAM_ALPHA;

      const receptor = this.receptors[lane];
      receptor.light.alpha = light;
      receptor.body.scale.set(1 - RECOIL_SCALE * bounce((now - controller.pressedAt[lane]) / RECOIL_MS));

      const keycap = this.keycaps[lane];
      keycap.body.y = KEYCAP_Y + KEYCAP_TRAVEL * light;
      keycap.light.alpha = light;
      keycap.label.tint = light > 0.5 ? COLOR.lane : COLOR.text;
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

/** 키캡을 받치는 판. 상단 구분선과 테두리, 아래 모서리만 둥근 모양, 옅은 그림자만 두고 꾸밈은 줄인다. */
function createDeck(speed: number) {
  const height = DECK_BOTTOM - DECK_TOP;
  const shadow = new Graphics();
  for (let i = 1; i <= 3; i += 1) {
    shadow.roundRect(0, DECK_TOP, STAGE_WIDTH, height + i * 2, DECK_RADIUS + i).fill({ color: 0x000000, alpha: 0.14 });
  }
  const panel = new Graphics()
    .moveTo(0, DECK_TOP)
    .lineTo(STAGE_WIDTH, DECK_TOP)
    .lineTo(STAGE_WIDTH, DECK_BOTTOM - DECK_RADIUS)
    .arcTo(STAGE_WIDTH, DECK_BOTTOM, STAGE_WIDTH - DECK_RADIUS, DECK_BOTTOM, DECK_RADIUS)
    .lineTo(DECK_RADIUS, DECK_BOTTOM)
    .arcTo(0, DECK_BOTTOM, 0, DECK_BOTTOM - DECK_RADIUS, DECK_RADIUS)
    .closePath()
    .fill(COLOR.deck)
    .stroke({ width: 1, color: COLOR.line, alpha: 0.16, alignment: 1 })
    .rect(0, DECK_TOP, STAGE_WIDTH, 1)
    .fill({ color: COLOR.line, alpha: 0.32 });

  const name = createText("4K GEAR", 10, COLOR.line);
  name.anchor.set(0, 0.5);
  name.position.set(DECK_LABEL_INSET, DECK_LABEL_Y);
  const speedLabel = createText(`${speed.toFixed(2)}x`, 10, COLOR.line);
  speedLabel.anchor.set(1, 0.5);
  speedLabel.position.set(STAGE_WIDTH - DECK_LABEL_INSET, DECK_LABEL_Y);
  for (const label of [name, speedLabel]) {
    label.style.letterSpacing = 1.5;
    label.alpha = DECK_LABEL_ALPHA;
  }
  const accentStart = DECK_LABEL_INSET + name.width + 12;
  const accentEnd = STAGE_WIDTH - DECK_LABEL_INSET - speedLabel.width - 12;
  const accent = new Graphics()
    .rect(accentStart, DECK_LABEL_Y, accentEnd - accentStart, 1)
    .fill({ color: COLOR.cyan, alpha: 0.2 });
  return [shadow, panel, accent, name, speedLabel];
}
