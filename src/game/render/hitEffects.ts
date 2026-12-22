import type { GameEvent } from "../engine/engine";
import { COLOR, GLOW_WIDTH, JUDGMENT_COLOR, LANES, laneCenterX } from "./playfield";
import { SpritePool } from "./spritePool";
import type { EffectTextures } from "./textures";

type BurstStyle = {
  sparks: number;
  /** 번갈아 쓰는 스파크 색. 비어 있으면 레인 색을 쓴다. */
  sparkColors: readonly number[];
  sparkSize: number;
  sparkSpeed: number;
  /** 색이 없으면 레인 색을 쓴다. */
  ring: { radius: number; durationSec: number; alpha: number; color?: number } | null;
  flashSec: number;
};

/** MISS는 파티클 없이 레인 하단 플래시로만 표시한다. */
type BurstKind = Exclude<GameEvent["kind"], "miss">;

const BURST: Record<BurstKind, BurstStyle> = {
  perfect: {
    sparks: 18,
    sparkColors: [0xffffff, COLOR.cyan, 0xa5f6ff],
    sparkSize: 1,
    sparkSpeed: 1,
    ring: { radius: 70, durationSec: 0.34, alpha: 1, color: JUDGMENT_COLOR.perfect },
    flashSec: 0.16,
  },
  good: {
    sparks: 12,
    sparkColors: [0xfbbf24, 0xfde68a],
    sparkSize: 0.8,
    sparkSpeed: 0.7,
    ring: { radius: 48, durationSec: 0.22, alpha: 0.7, color: JUDGMENT_COLOR.good },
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
  tick: {
    sparks: 6,
    sparkColors: [],
    sparkSize: 0.7,
    sparkSpeed: 0.6,
    ring: { radius: 40, durationSec: 0.2, alpha: 0.6 },
    flashSec: 0,
  },
  complete: {
    sparks: 14,
    sparkColors: [0xffffff],
    sparkSize: 0.9,
    sparkSpeed: 0.85,
    ring: { radius: 62, durationSec: 0.3, alpha: 0.9 },
    flashSec: 0.2,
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
 * 풀 크기는 컨트롤러가 보관하는 이벤트 수로 제한된다.
 */
export class HitEffects {
  private readonly pool = new SpritePool("add");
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
      if (event.kind !== "miss") this.drawBurst(event, event.kind, Math.max(0, time - event.at), lineY);
    }
    this.pool.end();
  }

  private drawBurst({ lane, at }: GameEvent, kind: BurstKind, age: number, lineY: number) {
    const style = BURST[kind];
    const x = laneCenterX(lane);
    const laneColor = LANES[lane].color;

    if (age < style.flashSec) {
      const flash = this.pool.take(this.textures.glow, 0xffffff, 1 - age / style.flashSec);
      flash.position.set(x, lineY);
      flash.setSize(GLOW_WIDTH, 70);
    }

    if (style.ring && age < style.ring.durationSec) {
      const progress = age / style.ring.durationSec;
      const alpha = style.ring.alpha * (1 - progress ** 2);
      const ring = this.pool.take(this.textures.ring, style.ring.color ?? laneColor, alpha);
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
      const color = style.sparkColors[i % style.sparkColors.length] ?? laneColor;
      const spark = this.pool.take(this.textures.glow, color, 1 - (age / lifeSec) ** 2);
      spark.position.set(x + vx * travel, lineY + vy * travel + (GRAVITY * age * age) / 2);
      spark.rotation = Math.atan2(speedY, speedX);
      // 빠를수록 진행 방향으로 길어진다.
      spark.setSize(size + Math.hypot(speedX, speedY) * 0.035, size);
    }
  }
}
