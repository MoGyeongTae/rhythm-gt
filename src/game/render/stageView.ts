import { Container, Graphics } from "pixi.js";
import { useSettingsStore } from "../../store/settingsStore";
import { controller } from "../controller";
import { Gear } from "./gear";
import { HitEffects } from "./hitEffects";
import { Hud } from "./hud";
import { NoteLayers } from "./noteLayers";
import {
  LANES,
  LANE_WIDTH,
  NOTE_SHAPES,
  STAGE_BLEED,
  STAGE_WIDTH,
  judgeLineY,
  scrollSpeed,
} from "./playfield";
import { COLOR, SEPARATOR_ALPHA } from "./stageStyle";
import { createEffectTextures } from "./textures";

/** 4레인 스테이지. 매 프레임 컨트롤러와 세션의 값을 읽어 그리기만 하고 게임 상태는 바꾸지 않는다. */
export class StageView {
  readonly root = new Container({ x: STAGE_BLEED });

  /** 플레이 중에는 설정을 바꿀 수 없으므로 두께와 판정선 위치는 스테이지를 만들 때 한 번만 읽는다. */
  private readonly noteShape = NOTE_SHAPES[useSettingsStore.getState().noteThickness];
  private readonly judgeLinePercent = useSettingsStore.getState().judgeLinePercent;

  private readonly textures = createEffectTextures();
  private readonly frame = new Graphics();
  private readonly gear = new Gear(this.textures);
  private readonly notes = new NoteLayers(this.textures, this.noteShape);
  private readonly hud = new Hud();
  private readonly hitEffects = new HitEffects(this.textures);

  private height = 0;
  private lineY = 0;

  constructor() {
    // 콤보와 판정 글자는 노트를 가리지 않게 노트 아래에, 카운트다운은 노트에 가려지지 않게 맨 위에 둔다.
    this.root.addChild(
      this.frame,
      this.notes.barLines,
      ...this.gear.beams,
      ...this.hud.labels,
      this.gear.keyArea,
      this.notes.mask,
      this.notes.noteRoot,
      this.gear.judgeLine,
      this.notes.holdBarRoot,
      this.hitEffects.root,
      ...this.hud.countdownLabels,
    );
  }

  update(height: number) {
    if (height !== this.height) this.layout(height);
    const time = controller.chartTime;
    const { lineY } = this;
    this.notes.update(time, lineY, scrollSpeed(height, useSettingsStore.getState().speed));
    this.gear.update(time);
    this.hitEffects.update(controller.events, time, lineY);
    this.hud.update(time);
  }

  destroy() {
    this.root.destroy({ children: true });
    for (const texture of Object.values(this.textures)) texture.destroy(true);
    this.notes.destroyTextures();
  }

  private layout(height: number) {
    this.height = height;
    const lineY = judgeLineY(height, this.judgeLinePercent);
    this.lineY = lineY;

    // 레인은 판정선까지만 그리고 그 아래는 기어가 덮는다. 데크 아래 여백은 캔버스 배경이다.
    this.frame.clear().rect(0, 0, STAGE_WIDTH, lineY).fill(COLOR.lane);
    for (let i = 1; i < LANES.length; i += 1) {
      this.frame.rect(i * LANE_WIDTH, 0, 1, lineY).fill({ color: COLOR.white, alpha: SEPARATOR_ALPHA });
    }
    for (const x of [0, STAGE_WIDTH - 1]) this.frame.rect(x, 0, 1, lineY).fill(COLOR.hairline);

    this.gear.layout(lineY);
    this.notes.layout(lineY);
    this.hud.layout(lineY);
  }
}
