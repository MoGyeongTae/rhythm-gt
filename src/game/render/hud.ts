import type { Text } from "pixi.js";
import { useGameStore } from "../../store/gameStore";
import { useSettingsStore } from "../../store/settingsStore";
import { controller } from "../controller";
import type { GameEvent } from "../engine/engine";
import { JUST_WINDOW_MS, type JudgmentKind } from "../engine/judgment";
import { COLOR, JUDGMENT_COLOR, STAGE_WIDTH } from "./playfield";
import { bounce, createText, fadeOut } from "./primitives";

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
/** 판정선 중앙에서 글자 중심까지. 가장 큰 히트 링(반지름 70px)보다 위에 두고, PERFECT가 커지는 순간에도 FAST / SLOW와 겹치지 않게 띄운다. */
const JUDGMENT_Y = -128;
const FAST_SLOW_Y = -92;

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

/** 콤보, 판정, FAST / SLOW 글자 */
export class Hud {
  private readonly combo = createText("", 112, COLOR.text);
  private readonly comboLabel = createText("COMBO", 13, COLOR.text, "400");
  /** 타격 순간에 글자를 새로 래스터하지 않도록 종류마다 미리 만든다. */
  private readonly judgments: Record<JudgmentKind, Text> = {
    perfect: createLabel("PERFECT", 30, JUDGMENT_COLOR.perfect),
    good: createLabel("GOOD", 25, JUDGMENT_COLOR.good),
    bad: createLabel("BAD", 22, JUDGMENT_COLOR.bad),
    miss: createLabel("MISS", 22, JUDGMENT_COLOR.miss),
  };
  private readonly fast = createLabel("FAST", 14, COLOR.fast);
  private readonly slow = createLabel("SLOW", 14, COLOR.slow);

  constructor() {
    for (const text of [this.combo, this.comboLabel]) {
      text.x = STAGE_WIDTH / 2;
      text.alpha = COMBO_ALPHA;
    }
  }

  /** 아래에 그리는 것부터 순서대로 */
  get labels() {
    return [this.combo, this.comboLabel, ...Object.values(this.judgments), this.fast, this.slow];
  }

  layout(lineY: number) {
    this.combo.y = lineY * 0.38;
    this.comboLabel.y = this.combo.y + COMBO_LABEL_Y;
    for (const label of Object.values(this.judgments)) label.y = lineY + JUDGMENT_Y;
    for (const label of [this.fast, this.slow]) label.y = lineY + FAST_SLOW_Y;
  }

  update(time: number) {
    this.updateJudgment(time, controller.events.findLast(isJudgment));
    this.updateCombo(time);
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

    const isOff = latest.kind !== "miss" && Math.abs(latest.errorMs) > JUST_WINDOW_MS;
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
