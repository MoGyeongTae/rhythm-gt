import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";
import { controller } from "./controller";
import { isLong, type GameEvent, type SessionNote } from "./engine";
import { HitEffects } from "./hitEffects";
import type { JudgmentKind } from "./judgment";
import { formatKeyCode } from "./laneKeys";
import {
  BAR_LINE_BEATS,
  BODY_WIDTH,
  COLOR,
  FONT_FAMILY,
  JUDGE_LINE_HEIGHT,
  JUDGMENT_COLOR,
  KEYCAP_SIZE,
  KEYCAP_TOP,
  KEYCAP_Y,
  KEY_AREA_HEIGHT,
  LANES,
  LANE_WIDTH,
  NOTE_HEIGHT,
  NOTE_WIDTH,
  STAGE_BLEED,
  STAGE_WIDTH,
  judgeLineY,
  laneCenterX,
  noteCenterY,
} from "./playfield";
import { SpritePool } from "./spritePool";
import { createEffectTextures, createNoteTexture, TAIL_HEIGHT } from "./textures";

const SEPARATOR_ALPHA = 0.18;
const BAR_LINE_ALPHA = 0.16;
const KEYCAP_RADIUS = 6;
/** 키캡 글자의 최대 폭. Num0처럼 긴 이름은 여기에 맞춰 줄인다. */
const KEYCAP_LABEL_WIDTH = 50;
const KEYCAP_TRAVEL = 3;
const BEAM_HEIGHT = 420;
const BEAM_ALPHA = 0.5;
const BEAM_FADE_MS = 140;
const RECOIL_MS = 130;
const RECOIL_SCALE = 0.07;
const MISS_FLASH_SEC = 0.28;
/** 판정 문구. 잠시 유지한 뒤 LABEL_SEC까지 흐려진다. */
const LABEL_ALPHA = 0.82;
const LABEL_HOLD_SEC = 0.2;
const LABEL_SEC = 0.5;
const LABEL_POP_SEC = 0.13;
const LABEL_POP_SCALE: Record<JudgmentKind, number> = { perfect: 0.35, good: 0.12, bad: 0, miss: 0 };
const COMBO_ALPHA = 0.28;
const COMBO_BOUNCE_SEC = 0.15;
const COMBO_BOUNCE_SCALE = 0.15;
/** 콤보 숫자 중심에서 COMBO 글자 중심까지 */
const COMBO_LABEL_Y = 72;
/** 판정선 중앙에서 글자 중심까지. 가장 큰 히트 링(반지름 70px)보다 위에 둔다. */
const JUDGMENT_Y = -124;
const FAST_SLOW_Y = -97;
/** 놓친 롱노트. 레인 색 대신 채도를 뺀 색을 쓴다. */
const LOST_COLOR = 0x9aa6c4;
const LOST_ALPHA = 0.25;
const BODY_ALPHA = 0.8;
const HOLD_FLICKER_HZ = 9;

/** 이 오차(ms)까지는 FAST / SLOW를 표시하지 않는다. */
const FAST_SLOW_THRESHOLD_MS = 25;

function createRect(color: number, width: number, height: number) {
  const sprite = new Sprite({ texture: Texture.WHITE, tint: color, anchor: 0.5 });
  sprite.setSize(width, height);
  return sprite;
}

function createText(text: string, fontSize: number, fill: number, fontWeight: "400" | "700" = "700") {
  return new Text({ text, anchor: 0.5, style: { fontFamily: FONT_FAMILY, fontSize, fontWeight, fill } });
}

/** 키 빔 위에서도 읽히도록 얇고 어두운 테두리를 두른 글자 */
function createLabel(text: string, fontSize: number, color: number) {
  const label = createText(text, fontSize, color);
  label.style.stroke = { color: COLOR.lane, width: 2, join: "round" };
  label.x = STAGE_WIDTH / 2;
  return label;
}

function isJudgment(event: GameEvent): event is GameEvent & { kind: JudgmentKind } {
  return event.kind !== "tick" && event.kind !== "complete";
}

/** 1에서 0으로 부드럽게 줄어든다. */
function fadeOut(progress: number) {
  const t = Math.min(1, Math.max(0, progress));
  return 1 - t * t * (3 - 2 * t);
}

/** 0에서 1까지 올라갔다가 0으로 돌아온다. 올라갈 때가 더 빠르다. */
function bounce(progress: number) {
  return progress <= 0 || progress >= 1 ? 0 : Math.sin(Math.PI * progress ** 0.6);
}

/** 4레인 스테이지. 매 프레임 컨트롤러와 세션의 값을 읽어 그리기만 하고 게임 상태는 바꾸지 않는다. */
export class StageView {
  readonly root = new Container({ x: STAGE_BLEED });

  private readonly textures = createEffectTextures();
  private readonly noteTextures = LANES.map(({ color }) => createNoteTexture(color));
  private readonly lostTexture = createNoteTexture(LOST_COLOR);
  private readonly frame = new Graphics();
  private readonly barLineLayer = new Container<Sprite>();
  private readonly beams: Sprite[];
  private readonly combo = createText("", 112, COLOR.text);
  private readonly comboLabel = createText("COMBO", 13, COLOR.text, "400");
  /** 리셉터, 키캡 */
  private readonly keyArea = new Container();
  private readonly receptors: Array<{ body: Container; light: Graphics }>;
  private readonly keycaps: Array<{ body: Container; light: Graphics; label: Text }>;
  /** 노트 위에 그리는 판정선 */
  private readonly judgeLine = new Container();
  /** 붉은 빛은 노트 아래, 판정선에 겹치는 띠는 판정선 위에 그린다. */
  private readonly missFlashes: Array<{ rise: Sprite; edge: Sprite }>;
  private readonly notes = new SpritePool();
  /** 놓친 노트가 키캡 뒤로 비치지 않게 키캡 상단에서 자른다. */
  private readonly noteMask = new Graphics();
  private readonly holdGlows = new SpritePool("add");
  private readonly hitEffects = new HitEffects(this.textures);
  /** 타격 순간에 글자를 새로 래스터하지 않도록 종류마다 미리 만든다. */
  private readonly judgments: Record<JudgmentKind, Text> = {
    perfect: createLabel("PERFECT", 30, JUDGMENT_COLOR.perfect),
    good: createLabel("GOOD", 25, JUDGMENT_COLOR.good),
    bad: createLabel("BAD", 22, JUDGMENT_COLOR.bad),
    miss: createLabel("MISS", 22, JUDGMENT_COLOR.miss),
  };
  private readonly fast = createLabel("FAST", 14, COLOR.fast);
  private readonly slow = createLabel("SLOW", 14, COLOR.slow);

  private height = 0;

  constructor() {
    this.beams = LANES.map(({ lane, color }) => {
      const beam = this.createRise(color, BEAM_HEIGHT);
      beam.blendMode = "add";
      beam.x = laneCenterX(lane);
      return beam;
    });
    this.receptors = LANES.map(({ lane, color }) => this.createReceptor(laneCenterX(lane), color));
    const { laneKeys } = useSettingsStore.getState();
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
      new Graphics().rect(0, 0, STAGE_WIDTH, KEY_AREA_HEIGHT).fill(COLOR.background),
      ...this.keycaps.map(({ body }) => body),
      glow,
      ...this.receptors.map(({ body }) => body),
      ...this.missFlashes.map(({ rise }) => rise),
    );
    this.judgeLine.addChild(halo, line, ...this.missFlashes.map(({ edge }) => edge));

    for (const text of [this.combo, this.comboLabel]) {
      text.x = STAGE_WIDTH / 2;
      text.alpha = COMBO_ALPHA;
    }

    this.notes.root.mask = this.noteMask;

    // 글자는 노트를 가리지 않게 노트 아래에 둔다.
    this.root.addChild(
      this.frame,
      this.barLineLayer,
      ...this.beams,
      this.combo,
      this.comboLabel,
      ...Object.values(this.judgments),
      this.fast,
      this.slow,
      this.keyArea,
      this.noteMask,
      this.notes.root,
      this.judgeLine,
      this.holdGlows.root,
      this.hitEffects.root,
    );
  }

  update(height: number) {
    if (height !== this.height) this.layout(height);
    const time = controller.chartTime;
    const lineY = judgeLineY(height);
    this.updateBarLines(time, lineY);
    this.updateNotes(time, lineY);
    this.updateHoldGlows(time, lineY);
    this.updateKeys();
    this.updateMissFlashes(time);
    this.hitEffects.update(controller.events, time, lineY);
    this.updateJudgment(time, controller.events.findLast(isJudgment));
    this.updateCombo(time);
  }

  destroy() {
    this.root.destroy({ children: true });
    for (const texture of [...Object.values(this.textures), ...this.noteTextures, this.lostTexture]) {
      texture.destroy(true);
    }
  }

  /** 레인 폭을 채우고 아래로 갈수록 밝아지는 빛. 아래 끝이 y = 0이다. */
  private createRise(color: number, height: number) {
    const sprite = new Sprite({ texture: this.textures.rise, tint: color, anchor: { x: 0.5, y: 1 } });
    sprite.setSize(LANE_WIDTH, height);
    return sprite;
  }

  private createReceptor(x: number, color: number) {
    const width = NOTE_WIDTH + 6;
    const height = NOTE_HEIGHT + 8;
    const slot = new Graphics()
      .roundRect(-width / 2, -height / 2, width, height, 5)
      .fill({ color: COLOR.lane, alpha: 0.6 })
      .stroke({ width: 1.5, color, alpha: 0.55 });
    const light = new Graphics()
      .roundRect(-width / 2, -height / 2, width, height, 5)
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
    const label = createText(text, 22, 0xffffff);
    label.scale.set(Math.min(1, KEYCAP_LABEL_WIDTH / label.width));
    const body = new Container({ x, y: KEYCAP_Y });
    body.addChild(cap, light, label);
    return { body, light, label };
  }

  private layout(height: number) {
    this.height = height;
    const lineY = judgeLineY(height);

    this.frame.clear().rect(0, 0, STAGE_WIDTH, height).fill(COLOR.lane);
    for (let i = 0; i <= LANES.length; i += 1) {
      const x = Math.min(i * LANE_WIDTH, STAGE_WIDTH - 1);
      this.frame.rect(x, 0, 1, height).fill({ color: COLOR.line, alpha: SEPARATOR_ALPHA });
    }

    this.noteMask
      .clear()
      .rect(-STAGE_BLEED, 0, STAGE_WIDTH + STAGE_BLEED * 2, lineY + KEYCAP_TOP)
      .fill(0xffffff);
    for (const beam of this.beams) beam.y = lineY;
    this.keyArea.y = lineY;
    this.judgeLine.y = lineY;
    this.combo.y = lineY * 0.38;
    this.comboLabel.y = this.combo.y + COMBO_LABEL_Y;
    for (const label of Object.values(this.judgments)) label.y = lineY + JUDGMENT_Y;
    for (const label of [this.fast, this.slow]) label.y = lineY + FAST_SLOW_Y;
  }

  /** 노트와 같은 식으로 위치를 구하므로 배속, 오프셋, 일시정지를 그대로 따른다. */
  private updateBarLines(time: number, lineY: number) {
    const { song } = controller;
    const { speed } = useSettingsStore.getState();
    const lines = this.barLineLayer.children;
    let used = 0;

    if (song) {
      const interval = (60 / song.bpm) * BAR_LINE_BEATS;
      for (let i = Math.max(0, Math.ceil(time / interval)); i * interval <= song.durationSec; i += 1) {
        const y = noteCenterY(i * interval, time, lineY, speed);
        if (y < 0) break;
        if (!lines[used]) {
          const line = createRect(COLOR.line, STAGE_WIDTH, 1);
          line.x = STAGE_WIDTH / 2;
          line.alpha = BAR_LINE_ALPHA;
          this.barLineLayer.addChild(line);
        }
        lines[used].y = y;
        lines[used].visible = true;
        used += 1;
      }
    }
    for (let i = used; i < lines.length; i += 1) lines[i].visible = false;
  }

  private updateNotes(time: number, lineY: number) {
    const { session } = controller;
    const { speed } = useSettingsStore.getState();
    this.notes.begin();
    if (session) {
      for (let i = session.firstActive; i < session.notes.length; i += 1) {
        const note = session.notes[i];
        const y = noteCenterY(note.time, time, lineY, speed);
        if (y < -NOTE_HEIGHT) break;
        if (note.state === "completed") continue;
        if (isLong(note)) this.drawLongNote(note, time, lineY, speed);
        else if (note.state === "pending") this.drawHead(note, y, lineY);
      }
    }
    this.notes.end();
  }

  private drawHead(note: SessionNote, y: number, lineY: number) {
    const isLost = note.judgment === "miss";
    const texture = isLost ? this.lostTexture : this.noteTextures[note.lane];
    // 판정선을 지난 노트는 MISS가 확정될 때까지 흐려진다.
    const alpha = y > lineY ? Math.max(0.15, 1 - (y - lineY) / KEY_AREA_HEIGHT) : 1;
    this.notes.take(texture, 0xffffff, isLost ? LOST_ALPHA : alpha).position.set(laneCenterX(note.lane), y);
  }

  /**
   * 몸통은 채보 시각으로만 위치를 구하고 지나간 부분을 잘라 낸다.
   * 누르는 동안에는 판정선에서 잘리므로, 머리를 일찍 누르면 머리가 판정선에 닿을 때부터 깎이고
   * 늦게 누르면 판정선 아래로 나온 부분만 사라진다.
   */
  private drawLongNote(note: SessionNote, time: number, lineY: number, speed: number) {
    const x = laneCenterX(note.lane);
    const headY = noteCenterY(note.time, time, lineY, speed);
    const top = noteCenterY(note.endTime, time, lineY, speed);
    const isHolding = note.state === "holding";
    let bottom = headY;
    if (isHolding) bottom = Math.min(headY, lineY);
    if (note.droppedAt !== null) {
      bottom = Math.min(headY, noteCenterY(note.droppedAt, time, lineY, speed));
    }

    const height = bottom - top;
    if (height > 0) {
      if (note.judgment === "miss") {
        const body = this.notes.take(Texture.WHITE, LOST_COLOR, LOST_ALPHA);
        body.setSize(BODY_WIDTH, height);
        body.position.set(x, top + height / 2);
      } else {
        const { color } = LANES[note.lane];
        // 재개한 뒤 아직 다시 누르지 않은 동안은 누르는 중으로 보이지 않게 한다.
        const alpha = isHolding && note.graceUntil === null ? 1 : BODY_ALPHA;
        const tailHeight = Math.min(TAIL_HEIGHT, height);
        const tail = this.notes.take(this.textures.tail, color, alpha);
        tail.height = tailHeight;
        tail.position.set(x, top + tailHeight / 2);
        if (height > tailHeight) {
          const body = this.notes.take(this.textures.body, color, alpha);
          body.height = height - tailHeight;
          body.position.set(x, top + tailHeight + body.height / 2);
        }
      }
    }
    // 누른 머리는 판정선에 닿으면 사라지고 지속 글로우가 이어받는다.
    if (bottom === headY && !(isHolding && headY >= lineY)) this.drawHead(note, headY, lineY);
  }

  /** 누르고 있는 롱노트의 판정선 빛. 곡 시각으로 흔들려 일시정지하면 함께 멈춘다. */
  private updateHoldGlows(time: number, lineY: number) {
    this.holdGlows.begin();
    for (const hold of controller.session?.holds ?? []) {
      if (!hold || hold.graceUntil !== null) continue;
      const x = laneCenterX(hold.lane);
      const flicker = 0.85 + 0.15 * Math.sin(2 * Math.PI * HOLD_FLICKER_HZ * time);
      const halo = this.holdGlows.take(this.textures.glow, LANES[hold.lane].color, flicker);
      halo.setSize(LANE_WIDTH * 1.5, 96);
      halo.position.set(x, lineY);
      const core = this.holdGlows.take(this.textures.glow, 0xffffff, flicker);
      core.setSize(LANE_WIDTH, 26);
      core.position.set(x, lineY);
    }
    this.holdGlows.end();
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

  private updateJudgment(time: number, latest: (GameEvent & { kind: JudgmentKind }) | undefined) {
    for (const label of Object.values(this.judgments)) label.visible = false;
    this.fast.visible = false;
    this.slow.visible = false;
    if (!latest) return;
    const age = Math.max(0, time - latest.at);
    if (age >= LABEL_SEC) return;

    const alpha = LABEL_ALPHA * fadeOut((age - LABEL_HOLD_SEC) / (LABEL_SEC - LABEL_HOLD_SEC));
    const label = this.judgments[latest.kind];
    label.visible = true;
    label.alpha = alpha;
    label.scale.set(1 + LABEL_POP_SCALE[latest.kind] * Math.max(0, 1 - age / LABEL_POP_SEC) ** 2);

    const isOff = latest.kind !== "miss" && Math.abs(latest.errorMs) > FAST_SLOW_THRESHOLD_MS;
    if (!isOff || !useSettingsStore.getState().showFastSlow) return;
    const timing = latest.errorMs < 0 ? this.fast : this.slow;
    timing.visible = true;
    timing.alpha = alpha;
  }

  private updateCombo(time: number) {
    const { combo } = useGameStore.getState().stats;
    const visible = combo > 1;
    this.combo.visible = visible;
    this.comboLabel.visible = visible;
    if (!visible) return;

    // 콤보가 있으면 완주를 뺀 마지막 이벤트가 곧 콤보가 늘어난 순간이다. 매번 1.0부터 계산해 크기가 쌓이지 않는다.
    const age = time - (controller.events.findLast(({ kind }) => kind !== "complete")?.at ?? 0);
    this.combo.text = String(combo);
    this.combo.scale.set(1 + COMBO_BOUNCE_SCALE * bounce(age / COMBO_BOUNCE_SEC));
  }
}
