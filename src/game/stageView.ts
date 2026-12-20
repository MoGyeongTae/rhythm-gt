import { Container, FillGradient, Graphics, Sprite, Text, Texture } from "pixi.js";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";
import { controller } from "./controller";
import type { JudgmentKind } from "./judgment";
import {
  COLOR,
  FONT_FAMILY,
  JUDGE_LINE_HEIGHT,
  KEY_AREA_HEIGHT,
  LANES,
  LANE_WIDTH,
  NOTE_HEIGHT,
  NOTE_WIDTH,
  STAGE_WIDTH,
  judgeLineY,
  laneCenterX,
  noteCenterY,
} from "./playfield";

const HAIRLINE_ALPHA = 0.12;
const KEYCAP_SIZE = 64;
const KEYCAP_Y = KEY_AREA_HEIGHT / 2 + 4;
const BEAM_HEIGHT = 360;
const BEAM_FADE_MS = 160;
const EFFECT_SEC = 0.32;
const LABEL_SEC = 0.5;
const COMBO_POP_SEC = 0.12;

const JUDGMENT_COLOR: Record<JudgmentKind, number> = {
  perfect: COLOR.accent,
  good: COLOR.text,
  bad: COLOR.muted,
  miss: COLOR.muted,
};

function createRect(color: number, width: number, height: number) {
  const sprite = new Sprite({ texture: Texture.WHITE, tint: color, anchor: 0.5 });
  sprite.setSize(width, height);
  return sprite;
}

function createText(fontSize: number, fill: number, fontWeight: "400" | "700" = "700") {
  return new Text({ text: "", anchor: 0.5, style: { fontFamily: FONT_FAMILY, fontSize, fontWeight, fill } });
}

/** 4레인 스테이지. 매 프레임 컨트롤러와 세션의 값을 읽어 그리기만 하고 게임 상태는 바꾸지 않는다. */
export class StageView {
  readonly root = new Container();

  private readonly beamGradient = new FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    colorStops: [
      { offset: 0, color: "rgba(255, 255, 255, 0)" },
      { offset: 1, color: "rgba(255, 255, 255, 0.3)" },
    ],
  });
  private readonly frame = new Graphics();
  private readonly beams: Graphics[];
  private readonly combo = createText(112, COLOR.text);
  private readonly comboLabel = createText(13, COLOR.muted, "400");
  private readonly noteLayer = new Container();
  private readonly notePool: Sprite[] = [];
  /** 판정선과 키캡. 판정선 아래로 내려간 노트를 키 영역이 가린다. */
  private readonly keyArea = new Container();
  private readonly keycaps: Array<{ fill: Sprite; label: Text }>;
  private readonly effects: Sprite[];
  private readonly judgment = createText(22, COLOR.text);

  private height = 0;

  constructor() {
    this.beams = LANES.map(({ lane, color }) => {
      const beam = new Graphics()
        .rect(0, -BEAM_HEIGHT, LANE_WIDTH, BEAM_HEIGHT)
        .fill(this.beamGradient);
      beam.tint = color;
      beam.x = lane * LANE_WIDTH;
      return beam;
    });

    const keyBackground = new Graphics().rect(0, 0, STAGE_WIDTH, KEY_AREA_HEIGHT).fill(COLOR.surface);
    const keyOutline = new Graphics();
    this.keycaps = LANES.map(({ lane, color, label: text }) => {
      const x = laneCenterX(lane);
      keyOutline
        .rect(x - KEYCAP_SIZE / 2, KEYCAP_Y - KEYCAP_SIZE / 2, KEYCAP_SIZE, KEYCAP_SIZE)
        .stroke({ width: 1, color: COLOR.text, alpha: 0.24, alignment: 1 });
      const fill = createRect(color, KEYCAP_SIZE, KEYCAP_SIZE);
      fill.position.set(x, KEYCAP_Y);
      const label = createText(22, COLOR.text);
      label.text = text;
      label.position.set(x, KEYCAP_Y);
      return { fill, label };
    });
    const judgeLine = createRect(COLOR.text, STAGE_WIDTH, JUDGE_LINE_HEIGHT);
    judgeLine.x = STAGE_WIDTH / 2;
    this.keyArea.addChild(
      keyBackground,
      keyOutline,
      ...this.keycaps.flatMap(({ fill, label }) => [fill, label]),
      judgeLine,
    );

    this.effects = LANES.map(({ lane }) => {
      const effect = createRect(COLOR.text, NOTE_WIDTH, NOTE_HEIGHT);
      effect.x = laneCenterX(lane);
      return effect;
    });

    this.comboLabel.text = "COMBO";
    for (const text of [this.combo, this.comboLabel, this.judgment]) text.x = STAGE_WIDTH / 2;

    this.root.addChild(
      this.frame,
      ...this.beams,
      this.combo,
      this.comboLabel,
      this.keyArea,
      this.noteLayer,
      ...this.effects,
      this.judgment,
    );
  }

  update(height: number) {
    if (height !== this.height) this.layout(height);
    const time = controller.chartTime;
    this.updateNotes(time);
    this.updateKeys();
    this.updateEffects(time);
    this.updateCombo(time);
  }

  destroy() {
    this.root.destroy({ children: true });
    this.beamGradient.destroy();
  }

  private layout(height: number) {
    this.height = height;
    const lineY = judgeLineY(height);

    this.frame.clear();
    for (let i = 0; i <= LANES.length; i += 1) {
      const x = Math.min(i * LANE_WIDTH, STAGE_WIDTH - 1);
      this.frame.rect(x, 0, 1, height).fill({ color: COLOR.text, alpha: HAIRLINE_ALPHA });
    }

    for (const beam of this.beams) beam.y = lineY;
    for (const effect of this.effects) effect.y = lineY;
    this.keyArea.y = lineY;
    this.combo.y = lineY * 0.38;
    this.comboLabel.y = this.combo.y + 68;
    this.judgment.y = lineY * 0.68;
  }

  private updateNotes(time: number) {
    const session = controller.session;
    const lineY = judgeLineY(this.height);
    const { speed } = useSettingsStore.getState();
    let used = 0;

    if (session) {
      for (let i = session.firstPending; i < session.notes.length; i += 1) {
        const note = session.notes[i];
        const y = noteCenterY(note.time, time, lineY, speed);
        if (y < -NOTE_HEIGHT) break;
        if (note.judgment !== null) continue;

        const sprite = this.noteSprite(used);
        sprite.tint = LANES[note.lane].color;
        sprite.position.set(laneCenterX(note.lane), y);
        // 판정선을 지난 노트는 MISS가 확정될 때까지 흐려진다.
        sprite.alpha = y > lineY ? Math.max(0.15, 1 - (y - lineY) / KEY_AREA_HEIGHT) : 1;
        sprite.visible = true;
        used += 1;
      }
    }
    for (let i = used; i < this.notePool.length; i += 1) this.notePool[i].visible = false;
  }

  private noteSprite(index: number) {
    if (!this.notePool[index]) {
      this.notePool[index] = createRect(COLOR.text, NOTE_WIDTH, NOTE_HEIGHT);
      this.noteLayer.addChild(this.notePool[index]);
    }
    return this.notePool[index];
  }

  private updateKeys() {
    const now = performance.now();
    LANES.forEach(({ lane }) => {
      const fade = 1 - (now - controller.pressedAt[lane]) / BEAM_FADE_MS;
      const light = controller.held[lane] ? 1 : Math.max(0, fade);
      this.beams[lane].alpha = light;
      this.keycaps[lane].fill.alpha = light;
      this.keycaps[lane].label.style.fill = light > 0.5 ? COLOR.background : COLOR.text;
    });
  }

  private updateEffects(time: number) {
    for (const effect of this.effects) effect.visible = false;

    for (const event of controller.events) {
      const progress = (time - event.at) / EFFECT_SEC;
      if (progress < 0 || progress >= 1 || event.kind === "miss") continue;
      const effect = this.effects[event.lane];
      const expand = 1 - (1 - progress) ** 3;
      effect.visible = true;
      effect.tint = JUDGMENT_COLOR[event.kind];
      effect.alpha = 1 - progress;
      effect.setSize(
        NOTE_WIDTH + (LANE_WIDTH - NOTE_WIDTH) * expand,
        event.kind === "perfect" ? NOTE_HEIGHT + 34 * expand : NOTE_HEIGHT * (1 - expand * 0.7),
      );
    }

    const latest = controller.events.at(-1);
    const age = latest ? (time - latest.at) / LABEL_SEC : 1;
    this.judgment.visible = latest !== undefined && age < 1;
    if (!latest || age >= 1) return;
    this.judgment.text = latest.kind.toUpperCase();
    this.judgment.style.fill = JUDGMENT_COLOR[latest.kind];
    this.judgment.alpha = 1 - Math.max(0, age) ** 3;
  }

  private updateCombo(time: number) {
    const { combo } = useGameStore.getState().stats;
    const visible = combo > 1;
    this.combo.visible = visible;
    this.comboLabel.visible = visible;
    if (!visible) return;

    const age = time - (controller.events.at(-1)?.at ?? 0);
    const pop = Math.max(0, 1 - Math.max(0, age) / COMBO_POP_SEC);
    this.combo.text = String(combo);
    this.combo.scale.set(1 + pop * 0.08);
  }
}
