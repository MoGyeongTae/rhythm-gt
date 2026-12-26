import type { Text } from "pixi.js";
import { useGameStore } from "../../store/gameStore";
import { useSettingsStore } from "../../store/settingsStore";
import { controller } from "../controller";
import type { GameEvent } from "../engine/engine";
import { JUST_WINDOW_MS, type JudgmentKind } from "../engine/judgment";
import { STAGE_WIDTH } from "./playfield";
import { bounce, createText, fadeOut } from "./primitives";
import { COLOR, COUNTDOWN_OUTLINE, JUDGMENT_COLOR } from "./stageStyle";

/** 판정 문구. 잠시 유지한 뒤 LABEL_SEC까지 흐려진다. */
const LABEL_HOLD_SEC = 0.2;
const LABEL_SEC = 0.5;
const LABEL_POP_SEC = 0.13;
const LABEL_POP_SCALE: Record<JudgmentKind, number> = { perfect: 0.35, good: 0.12, bad: 0, miss: 0 };
const COMBO_ALPHA = 0.28;
const COMBO_BOUNCE_SEC = 0.15;
const COMBO_BOUNCE_SCALE = 0.15;
/** 콤보 숫자 중심에서 COMBO 글자 중심까지 */
const COMBO_LABEL_Y = 72;
/**
 * 카운트다운은 콤보 자리에 띄우고 그동안 콤보는 감춘다. 숫자마다 커졌다가 줄고, 다음 숫자 전에 흐려진다.
 * 흐려지기 전에는 노트가 글자 안으로 비치지 않게 불투명하다.
 */
const COUNTDOWN_POP_SEC = 0.18;
const COUNTDOWN_POP_SCALE = 0.25;
const COUNTDOWN_HOLD_SEC = 0.5;
const READY_FADE_SEC = 0.3;
/** 판정선 중앙에서 글자 중심까지. 가장 큰 히트 링보다 위에 두고, PERFECT가 커지는 순간에도 FAST / SLOW와 겹치지 않게 띄운다. */
const JUDGMENT_Y = -128;
const FAST_SLOW_Y = -92;
/** 콤보 숫자 중심의 높이(판정선 y에 대한 비율) */
const COMBO_Y_RATIO = 0.38;
/** 레인이 짧을 때 콤보 숫자 중심에서 판정선까지 남기는 거리. 카운트다운과 PERFECT가 가장 커져도 서로 겹치지 않는다. */
const COMBO_LINE_GAP = 242;
/** 카운트다운이 가장 커져도 화면 위로 잘리지 않는 높이 */
const COMBO_MIN_Y = 80;

/** 키 빔 위에서도 읽히도록 얇고 어두운 테두리를 두른 글자 */
function createLabel(text: string, fontSize: number, color: number) {
  const label = createText(text, fontSize, color);
  label.style.stroke = { color: COLOR.lane, width: 2, join: "round" };
  label.x = STAGE_WIDTH / 2;
  return label;
}

/** 노트 위에 그리는 글자. 어두운 외곽선과 옅은 그림자로 노트와 떼어 놓는다. */
function createCountdownText(text: string, fontSize: number, outlineWidth: number, fontWeight?: "400" | "700") {
  const label = createText(text, fontSize, COLOR.text, fontWeight);
  const { color, shadowBlur, shadowAlpha } = COUNTDOWN_OUTLINE;
  label.style.stroke = { color, width: outlineWidth, join: "round" };
  label.style.dropShadow = { color, alpha: shadowAlpha, blur: shadowBlur, angle: 0, distance: 0 };
  // 그림자가 텍스처 가장자리에서 잘리지 않게 한다.
  label.style.padding = shadowBlur * 2;
  label.x = STAGE_WIDTH / 2;
  return label;
}

function isJudgment(event: GameEvent): event is GameEvent & { kind: JudgmentKind } {
  return event.kind !== "tick" && event.kind !== "complete";
}

/** 콤보, 카운트다운, 판정, FAST / SLOW 글자 */
export class Hud {
  private readonly combo = createText("", 112, COLOR.text);
  private readonly comboLabel = createText("COMBO", 13, COLOR.text, "400");
  private readonly countdown = createCountdownText("", 112, COUNTDOWN_OUTLINE.numberWidth);
  private readonly ready = createCountdownText("READY", 13, COUNTDOWN_OUTLINE.readyWidth, "400");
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

  /** 노트 아래에 두는 글자. 아래에 그리는 것부터 순서대로 */
  get labels() {
    return [
      this.combo,
      this.comboLabel,
      ...Object.values(this.judgments),
      this.fast,
      this.slow,
    ];
  }

  /** 노트와 이펙트보다 위에 두는 글자 */
  get countdownLabels() {
    return [this.countdown, this.ready];
  }

  layout(lineY: number) {
    this.combo.y = Math.max(COMBO_MIN_Y, Math.min(lineY * COMBO_Y_RATIO, lineY - COMBO_LINE_GAP));
    this.comboLabel.y = this.combo.y + COMBO_LABEL_Y;
    this.countdown.y = this.combo.y;
    this.ready.y = this.comboLabel.y;
    for (const label of Object.values(this.judgments)) label.y = lineY + JUDGMENT_Y;
    for (const label of [this.fast, this.slow]) label.y = lineY + FAST_SLOW_Y;
  }

  update(time: number) {
    this.updateJudgment(time, controller.events.findLast(isJudgment));
    const { countdownSec } = controller;
    this.updateCountdown(countdownSec);
    this.updateCombo(time, countdownSec === null);
  }

  private updateJudgment(time: number, latest: (GameEvent & { kind: JudgmentKind }) | undefined) {
    for (const label of Object.values(this.judgments)) label.visible = false;
    this.fast.visible = false;
    this.slow.visible = false;
    if (!latest) return;
    const age = Math.max(0, time - latest.at);
    if (age >= LABEL_SEC) return;

    const alpha = fadeOut((age - LABEL_HOLD_SEC) / (LABEL_SEC - LABEL_HOLD_SEC));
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

  private updateCountdown(leftSec: number | null) {
    this.countdown.visible = leftSec !== null;
    this.ready.visible = leftSec !== null;
    if (leftSec === null) return;

    const count = Math.ceil(leftSec);
    const age = count - leftSec;
    this.countdown.text = String(count);
    this.countdown.scale.set(1 + COUNTDOWN_POP_SCALE * Math.max(0, 1 - age / COUNTDOWN_POP_SEC) ** 2);
    this.countdown.alpha = fadeOut((age - COUNTDOWN_HOLD_SEC) / (1 - COUNTDOWN_HOLD_SEC));
    this.ready.alpha = Math.min(1, leftSec / READY_FADE_SEC);
  }

  private updateCombo(time: number, isShown: boolean) {
    const { combo } = useGameStore.getState().stats;
    const visible = isShown && combo > 1;
    this.combo.visible = visible;
    this.comboLabel.visible = visible;
    if (!visible) return;

    // 콤보가 있으면 완주를 뺀 마지막 이벤트가 곧 콤보가 늘어난 순간이다. 매번 1.0부터 계산해 크기가 쌓이지 않는다.
    const age = time - (controller.events.findLast(({ kind }) => kind !== "complete")?.at ?? 0);
    this.combo.text = String(combo);
    this.combo.scale.set(1 + COMBO_BOUNCE_SCALE * bounce(age / COMBO_BOUNCE_SEC));
  }
}
