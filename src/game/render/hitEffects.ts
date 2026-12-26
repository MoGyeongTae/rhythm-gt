import { Texture } from "pixi.js";
import type { GameEvent } from "../engine/engine";
import { LANES, NOTE_WIDTH, laneCenterX } from "./playfield";
import { SpritePool } from "./spritePool";
import { COLOR, JUDGMENT_COLOR } from "./stageStyle";
import type { EffectTextures } from "./textures";

type HitStyle = {
  /** 바깥으로 퍼지는 원. 색이 없으면 레인 색을 쓴다. */
  ring: { radius: number; durationSec: number; alpha: number; color?: number } | null;
  /** 판정선에서 위아래로 얇아지는 띠. 색이 없으면 레인 색을 쓴다. */
  flash: { height: number; durationSec: number; alpha: number; color?: number } | null;
};

/** MISS는 레인 하단 플래시로만 표시한다. */
type HitKind = Exclude<GameEvent["kind"], "miss">;

const HIT: Record<HitKind, HitStyle> = {
  perfect: {
    ring: { radius: 64, durationSec: 0.28, alpha: 1, color: JUDGMENT_COLOR.perfect },
    flash: { height: 30, durationSec: 0.14, alpha: 1, color: COLOR.white },
  },
  good: {
    ring: { radius: 48, durationSec: 0.22, alpha: 0.8 },
    flash: { height: 20, durationSec: 0.11, alpha: 0.8 },
  },
  bad: {
    ring: null,
    flash: { height: 12, durationSec: 0.12, alpha: 0.7, color: COLOR.muted },
  },
  tick: {
    ring: { radius: 38, durationSec: 0.18, alpha: 0.7, color: COLOR.judgeLine },
    flash: null,
  },
  complete: {
    ring: { radius: 58, durationSec: 0.26, alpha: 1, color: COLOR.white },
    flash: { height: 24, durationSec: 0.14, alpha: 1 },
  },
};

/**
 * 히트 이펙트. 모양을 판정 시각부터 지난 시간으로 계산하므로 쌓이는 상태가 없고 일시정지하면 함께 멈춘다.
 * 풀 크기는 컨트롤러가 보관하는 이벤트 수로 제한된다.
 */
export class HitEffects {
  private readonly pool = new SpritePool();
  private readonly textures: EffectTextures;

  constructor(textures: EffectTextures) {
    this.textures = textures;
  }

  get root() {
    return this.pool.root;
  }

  update(events: readonly GameEvent[], time: number, lineY: number) {
    this.pool.begin();
    for (const event of events) {
      if (event.kind !== "miss") this.drawHit(event, event.kind, Math.max(0, time - event.at), lineY);
    }
    this.pool.end();
  }

  private drawHit({ lane }: GameEvent, kind: HitKind, age: number, lineY: number) {
    const { ring, flash } = HIT[kind];
    const x = laneCenterX(lane);
    const laneColor = LANES[lane].color;

    if (flash && age < flash.durationSec) {
      const progress = age / flash.durationSec;
      // 흐려지기보다 먼저 얇아져 어두운 레인 위에 회색 면으로 남지 않는다.
      const bar = this.pool.take(Texture.WHITE, flash.color ?? laneColor, flash.alpha * (1 - progress ** 3));
      bar.position.set(x, lineY);
      bar.setSize(NOTE_WIDTH, flash.height * (1 - progress) ** 2);
    }

    if (ring && age < ring.durationSec) {
      const progress = age / ring.durationSec;
      const circle = this.pool.take(this.textures.ring, ring.color ?? laneColor, ring.alpha * (1 - progress ** 2));
      circle.position.set(x, lineY);
      circle.setSize(2 * ring.radius * (0.35 + 0.65 * (1 - (1 - progress) ** 3)));
    }
  }
}
