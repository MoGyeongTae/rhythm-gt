import { Container, Graphics, Texture, type Sprite } from "pixi.js";
import { controller } from "../controller";
import { isLong, type SessionNote } from "../engine/engine";
import { firstIndexFrom } from "../engine/timing";
import {
  BODY_WIDTH,
  DECK_TOP,
  LANES,
  NOTE_WIDTH,
  PAST_FADE_DISTANCE,
  STAGE_BLEED,
  STAGE_WIDTH,
  laneCenterX,
  noteCenterY,
  type NoteShape,
} from "./playfield";
import { createRect } from "./primitives";
import { SpritePool } from "./spritePool";
import { COLOR } from "./stageStyle";
import { createNoteTexture, TAIL_HEIGHT, type EffectTextures } from "./textures";

/** 놓친 롱노트. 레인 색과 테두리 없이 회색 면만 남긴다. */
const LOST_ALPHA = 0.22;
/** 누르고 있는 롱노트가 판정선에 남기는 띠의 두께 */
const HOLD_BAR_HEIGHT = 8;

/** 단타, 롱노트, 마디선, 홀드 표시. 사이에 다른 층이 끼므로 층을 따로 내놓는다. */
export class NoteLayers {
  readonly barLines = new Container<Sprite>();
  /** 놓친 노트가 기어 데크 뒤로 비치지 않게 데크 상단에서 자른다. */
  readonly mask = new Graphics();
  private readonly notes = new SpritePool();
  private readonly holdBars = new SpritePool();
  private readonly noteTextures: Texture[];
  private readonly lostTexture: Texture;
  private readonly noteHeight: number;
  private readonly textures: EffectTextures;

  constructor(textures: EffectTextures, noteShape: NoteShape) {
    this.textures = textures;
    this.noteTextures = LANES.map(({ color }) => createNoteTexture(color, noteShape));
    this.lostTexture = createNoteTexture(COLOR.muted, noteShape);
    this.noteHeight = noteShape.height;
    this.notes.root.mask = this.mask;
  }

  get noteRoot() {
    return this.notes.root;
  }

  get holdBarRoot() {
    return this.holdBars.root;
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
    this.updateHoldBars(lineY);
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
        const line = createRect(COLOR.hairline, STAGE_WIDTH, 1);
        line.x = STAGE_WIDTH / 2;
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
        const body = this.notes.take(Texture.WHITE, COLOR.muted, LOST_ALPHA);
        body.setSize(BODY_WIDTH, height);
        body.position.set(x, top + height / 2);
      } else {
        const { color } = LANES[note.lane];
        // 재개한 뒤 아직 다시 누르지 않은 동안은 누르는 중으로 보이지 않게 한다.
        const isHeld = isHolding && note.graceUntil === null;
        const { tail: tailTexture, body: bodyTexture } = isHeld
          ? { tail: this.textures.heldTail, body: this.textures.heldBody }
          : this.textures;
        const tailHeight = Math.min(TAIL_HEIGHT, height);
        const tail = this.notes.take(tailTexture, color, 1);
        tail.height = tailHeight;
        tail.position.set(x, top + tailHeight / 2);
        if (height > tailHeight) {
          const body = this.notes.take(bodyTexture, color, 1);
          body.height = height - tailHeight;
          body.position.set(x, top + tailHeight + body.height / 2);
        }
      }
    }
    // 누른 머리는 판정선에 닿으면 사라지고 홀드 띠가 이어받는다.
    if (bottom === headY && !(isHolding && headY >= lineY)) this.drawHead(note, headY, lineY);
  }

  /** 누르고 있는 롱노트는 판정선 위에 레인 색 띠를 남긴다. */
  private updateHoldBars(lineY: number) {
    this.holdBars.begin();
    for (const hold of controller.session?.holds ?? []) {
      if (!hold || hold.graceUntil !== null) continue;
      const bar = this.holdBars.take(Texture.WHITE, LANES[hold.lane].color, 1);
      bar.setSize(NOTE_WIDTH, HOLD_BAR_HEIGHT);
      bar.position.set(laneCenterX(hold.lane), lineY);
    }
    this.holdBars.end();
  }
}
