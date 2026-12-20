import { Container, Sprite, type Texture } from "pixi.js";
import type { JudgmentEvent } from "./engine";
import type { JudgmentKind } from "./judgment";
import { JUDGMENT_COLOR, laneCenterX } from "./playfield";
import type { EffectTextures } from "./textures";

type BurstStyle = {
  sparks: number;
  /** 번갈아 쓰는 스파크 색 */
  sparkColors: readonly number[];
  sparkSize: number;
  sparkSpeed: number;
  ring: { radius: number; durationSec: number; alpha: number } | null;
  flashSec: number;
};

/** MISS는 파티클 없이 레인 하단 플래시로만 표시한다. */
type BurstKind = Exclude<JudgmentKind, "miss">;

const BURST: Record<BurstKind, BurstStyle> = {
  perfect: {
    sparks: 18,
    sparkColors: [0xffffff, 0x38e8ff, 0xa5f6ff],
    sparkSize: 1,
    sparkSpeed: 1,
    ring: { radius: 70, durationSec: 0.34, alpha: 1 },
    flashSec: 0.16,
  },
  good: {
    sparks: 12,
    sparkColors: [0xfbbf24, 0xfde68a],
    sparkSize: 0.8,
    sparkSpeed: 0.7,
    ring: { radius: 48, durationSec: 0.22, alpha: 0.7 },
    flashSec: 0,
  },
  bad: {
    sparks: 5,
    sparkColors: [0x64748b],
    sparkSize: 0.6,
    sparkSpeed: 0.45,
    ring: null,
    flashSec: 0,
  },
};

const DRAG = 5;
const GRAVITY = 900;
const VARIANT_COUNT = 8;
const MAX_SPARKS = BURST.perfect.sparks;

type Spark = { vx: number; vy: number; lifeSec: number; size: number };

function createSpark(): Spark {
  // 각도 0이 위쪽인 부채꼴로 퍼진다.
  const angle = (Math.random() - 0.5) * Math.PI * 1.1;
  const speed = 240 + Math.random() * 420;
  return {
    vx: Math.sin(angle) * speed * 0.7,
    vy: -Math.cos(angle) * speed,
    lifeSec: 0.26 + Math.random() * 0.2,
    size: 8 + Math.random() * 6,
  };
}

/** 타격마다 난수를 뽑지 않도록 미리 만들어 둔 흩어짐 모양 */
const VARIANTS = Array.from({ length: VARIANT_COUNT }, () => Array.from({ length: MAX_SPARKS }, createSpark));

/**
 * 히트 버스트. 모양을 판정 시각부터 지난 시간으로 계산하므로 쌓이는 상태가 없고 일시정지하면 함께 멈춘다.
 * 스프라이트는 풀에서 재사용하며, 풀 크기는 컨트롤러가 보관하는 판정 수로 제한된다.
 */
export class HitEffects {
  readonly root = new Container();
  private readonly pool: Sprite[] = [];
  private readonly textures: EffectTextures;
  private used = 0;

  constructor(textures: EffectTextures) {
    this.textures = textures;
  }

  update(events: readonly JudgmentEvent[], time: number, lineY: number) {
    this.used = 0;
    for (const event of events) {
      if (event.kind !== "miss") this.drawBurst(event, event.kind, Math.max(0, time - event.at), lineY);
    }
    for (let i = this.used; i < this.pool.length; i += 1) this.pool[i].visible = false;
  }

  private drawBurst({ lane, at }: JudgmentEvent, kind: BurstKind, age: number, lineY: number) {
    const style = BURST[kind];
    const x = laneCenterX(lane);

    if (age < style.flashSec) {
      const flash = this.take(this.textures.glow, 0xffffff, 1 - age / style.flashSec);
      flash.position.set(x, lineY);
      flash.setSize(150, 70);
    }

    if (style.ring && age < style.ring.durationSec) {
      const progress = age / style.ring.durationSec;
      const ring = this.take(this.textures.ring, JUDGMENT_COLOR[kind], style.ring.alpha * (1 - progress ** 2));
      ring.position.set(x, lineY);
      ring.setSize(2 * style.ring.radius * (0.25 + 0.75 * (1 - (1 - progress) ** 3)));
    }

    const variant = VARIANTS[Math.abs(Math.round(at * 1000) + lane * 3) % VARIANT_COUNT];
    const decay = Math.exp(-DRAG * age);
    const travel = ((1 - decay) / DRAG) * style.sparkSpeed;
    for (let i = 0; i < style.sparks; i += 1) {
      const { vx, vy, lifeSec, size: baseSize } = variant[i];
      if (age >= lifeSec) continue;
      const speedX = vx * decay * style.sparkSpeed;
      const speedY = vy * decay * style.sparkSpeed + GRAVITY * age;
      const size = baseSize * style.sparkSize;
      const color = style.sparkColors[i % style.sparkColors.length];
      const spark = this.take(this.textures.glow, color, 1 - (age / lifeSec) ** 2);
      spark.position.set(x + vx * travel, lineY + vy * travel + (GRAVITY * age * age) / 2);
      spark.rotation = Math.atan2(speedY, speedX);
      // 빠를수록 진행 방향으로 길어진다.
      spark.setSize(size + Math.hypot(speedX, speedY) * 0.035, size);
    }
  }

  private take(texture: Texture, tint: number, alpha: number) {
    let sprite = this.pool[this.used];
    if (!sprite) {
      sprite = new Sprite({ anchor: 0.5, blendMode: "add" });
      this.pool.push(sprite);
      this.root.addChild(sprite);
    }
    this.used += 1;
    sprite.texture = texture;
    sprite.tint = tint;
    sprite.alpha = alpha;
    sprite.rotation = 0;
    sprite.visible = true;
    return sprite;
  }
}
