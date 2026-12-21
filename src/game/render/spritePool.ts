import { Container, Sprite, type BLEND_MODES, type Texture } from "pixi.js";

/** 매 프레임 begin, take, end 순서로 불러 스프라이트를 재사용한다. 먼저 꺼낸 것이 아래에 그려진다. */
export class SpritePool {
  readonly root = new Container<Sprite>();
  private readonly blendMode: BLEND_MODES;
  private used = 0;

  constructor(blendMode: BLEND_MODES = "normal") {
    this.blendMode = blendMode;
  }

  begin() {
    this.used = 0;
  }

  /** 기준점은 가운데다. 위치와 크기는 부르는 쪽에서 정한다. */
  take(texture: Texture, tint: number, alpha: number) {
    let sprite = this.root.children[this.used];
    if (!sprite) {
      sprite = new Sprite({ anchor: 0.5, blendMode: this.blendMode });
      this.root.addChild(sprite);
    }
    this.used += 1;
    sprite.texture = texture;
    sprite.scale.set(1);
    sprite.rotation = 0;
    sprite.tint = tint;
    sprite.alpha = alpha;
    sprite.visible = true;
    return sprite;
  }

  end() {
    for (let i = this.used; i < this.root.children.length; i += 1) this.root.children[i].visible = false;
  }
}
