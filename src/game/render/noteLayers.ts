import { Container, Graphics, Texture, type Sprite } from "pixi.js";
import { controller } from "../controller";
import { isLong, type SessionNote } from "../engine/engine";
import { firstIndexFrom } from "../engine/timing";
import {
  BODY_WIDTH,
  COLOR,
  DECK_TOP,
  GLOW_WIDTH,
  LANES,
  LANE_WIDTH,
  PAST_FADE_DISTANCE,
  STAGE_BLEED,
  STAGE_WIDTH,
  laneCenterX,
  noteCenterY,
  type NoteShape,
} from "./playfield";
import { createRect } from "./primitives";
import { SpritePool } from "./spritePool";
import { BODY_ALPHA } from "./stageStyle";
import { createNoteTexture, TAIL_HEIGHT, type EffectTextures } from "./textures";

const BAR_LINE_ALPHA = 0.16;
/** 놓친 롱노트. 레인 색 대신 채도를 뺀 색을 쓴다. */
const LOST_COLOR = 0x9aa6c4;
const LOST_ALPHA = 0.25;
const HOLD_FLICKER_HZ = 9;
/** 빔과 롱노트 몸통 위에 더해져 쉽게 하얗게 포화하므로 흰 코어를 더 낮춘다. */
const HOLD_HALO_ALPHA = 0.75;
const HOLD_CORE_ALPHA = 0.45;

/** 단타, 롱노트, 마디선, 홀드 글로우. 사이에 다른 층이 끼므로 층을 따로 내놓는다. */
export class NoteLayers {
  readonly barLines = new Container<Sprite>();
  /** 놓친 노트가 기어 데크 뒤로 비치지 않게 데크 상단에서 자른다. */
  readonly mask = new Graphics();
  private readonly notes = new SpritePool();
  private readonly holdGlows = new SpritePool("add");
  private readonly noteTextures: Texture[];
  private readonly lostTexture: Texture;
  private readonly noteHeight: number;
  private readonly textures: EffectTextures;

  constructor(textures: EffectTextures, noteShape: NoteShape) {
    this.textures = textures;
    this.noteTextures = LANES.map(({ color }) => createNoteTexture(color, noteShape));
    this.lostTexture = createNoteTexture(LOST_COLOR, noteShape);
    this.noteHeight = noteShape.height;
    this.notes.root.mask = this.mask;
  }

  get noteRoot() {
    return this.notes.root;
  }

  get holdGlowRoot() {
    return this.holdGlows.root;
  }

  layout(lineY: number) {
    this.mask
      .clear()
      .rect(-STAGE_BLEED, 0, STAGE_WIDTH + STAGE_BLEED * 2, lineY + DECK_TOP)
      .fill(0xffffff);
  }

  update(time: number, lineY: number, pxPerSec: number) {
    this.updateBarLines(time, lineY, pxPerSec);
    this.updateNotes(time, lineY, pxPerSec);
    this.updateHoldGlows(time, lineY);
  }

  /** 직접 만든 텍스처만 지운다. 층은 스테이지가 지운다. */
  destroyTextures() {
    for (const texture of [...this.noteTextures, this.lostTexture]) texture.destroy(true);
  }

  /** 노트와 같은 식으로 위치를 구하므로 배속, 오프셋, 일시정지를 그대로 따른다. */
  private updateBarLines(time: number, lineY: number, pxPerSec: number) {
    const { barLines } = controller;
    const lines = this.barLines.children;
    let used = 0;

    for (let i = firstIndexFrom(barLines, time); i < barLines.length; i += 1) {
      const y = noteCenterY(barLines[i], time, lineY, pxPerSec);
      if (y < 0) break;
      if (!lines[used]) {
        const line = createRect(COLOR.line, STAGE_WIDTH, 1);
        line.x = STAGE_WIDTH / 2;
        line.alpha = BAR_LINE_ALPHA;
        this.barLines.addChild(line);
      }
      lines[used].y = y;
      lines[used].visible = true;
      used += 1;
    }
    for (let i = used; i < lines.length; i += 1) lines[i].visible = false;
  }

  private updateNotes(time: number, lineY: number, pxPerSec: number) {
    const { session } = controller;
    this.notes.begin();
    if (session) {
      for (let i = session.firstActive; i < session.notes.length; i += 1) {
        const note = session.notes[i];
        const y = noteCenterY(note.time, time, lineY, pxPerSec);
        if (y < -this.noteHeight) break;
        if (note.state === "completed") continue;
        if (isLong(note)) this.drawLongNote(note, time, lineY, pxPerSec);
        else if (note.state === "pending") this.drawHead(note, y, lineY);
      }
    }
    this.notes.end();
  }

  private drawHead(note: SessionNote, y: number, lineY: number) {
    const isLost = note.judgment === "miss";
    const texture = isLost ? this.lostTexture : this.noteTextures[note.lane];
    // 판정선을 지난 노트는 MISS가 확정될 때까지 흐려진다.
    const alpha = y > lineY ? Math.max(0.15, 1 - (y - lineY) / PAST_FADE_DISTANCE) : 1;
    this.notes.take(texture, 0xffffff, isLost ? LOST_ALPHA : alpha).position.set(laneCenterX(note.lane), y);
  }

  /**
   * 몸통은 채보 시각으로만 위치를 구하고 지나간 부분을 잘라 낸다.
   * 누르는 동안에는 판정선에서 잘리므로, 머리를 일찍 누르면 머리가 판정선에 닿을 때부터 깎이고
   * 늦게 누르면 판정선 아래로 나온 부분만 사라진다.
   */
  private drawLongNote(note: SessionNote, time: number, lineY: number, pxPerSec: number) {
    const x = laneCenterX(note.lane);
    const headY = noteCenterY(note.time, time, lineY, pxPerSec);
    const top = noteCenterY(note.endTime, time, lineY, pxPerSec);
    const isHolding = note.state === "holding";
    let bottom = headY;
    if (isHolding) bottom = Math.min(headY, lineY);
    if (note.droppedAt !== null) {
      bottom = Math.min(headY, noteCenterY(note.droppedAt, time, lineY, pxPerSec));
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
      const halo = this.holdGlows.take(this.textures.glow, LANES[hold.lane].color, flicker * HOLD_HALO_ALPHA);
      halo.setSize(GLOW_WIDTH, 96);
      halo.position.set(x, lineY);
      const core = this.holdGlows.take(this.textures.glow, 0xffffff, flicker * HOLD_CORE_ALPHA);
      core.setSize(LANE_WIDTH, 26);
      core.position.set(x, lineY);
    }
    this.holdGlows.end();
  }
}
