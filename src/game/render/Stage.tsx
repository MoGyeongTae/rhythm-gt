import { Application, useApplication } from "@pixi/react";
import type { Application as PixiApplication } from "pixi.js";
import { useEffect, useRef, useState } from "react";
import { STAGE_BLEED, STAGE_WIDTH } from "./playfield";
import { COLOR } from "./stageStyle";
import { StageView } from "./stageView";

/** 알파가 0이어도 색은 뒤의 이미지에 더해지므로 색도 비운다. 색을 넣으면 알파가 1로 돌아가므로 알파를 나중에 넣는다. */
function paintBackground({ renderer: { background } }: PixiApplication, isTransparent: boolean) {
  background.color = isTransparent ? 0x000000 : COLOR.background;
  background.alpha = isTransparent ? 0 : 1;
}

function StageLayer() {
  const { app, isInitialised } = useApplication();

  useEffect(() => {
    // StrictMode에서는 비동기 초기화가 끝나기 전에 먼저 렌더된다.
    // 초기화가 끝나기 전에 화면을 나가면 이미 파괴되어 stage가 없는 app으로 불린다.
    if (!isInitialised || !app.stage) return;
    const view = new StageView();
    const update = () => view.update(app.screen.height);
    app.stage.addChild(view.root);
    app.ticker.add(update);
    return () => {
      // Application이 먼저 파괴되면 ticker는 이미 없다.
      app.ticker?.remove(update);
      view.destroy();
    };
  }, [app, isInitialised]);

  return null;
}

type StageProps = {
  /** 투명해질 수 있는 캔버스로 만든다. 캔버스를 만든 뒤에는 바꿀 수 없다. */
  canBeTransparent: boolean;
  /** 지금 뒤의 배경 이미지를 비춘다. */
  isTransparent: boolean;
};

export function Stage({ canBeTransparent, isTransparent }: StageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [app, setApp] = useState<PixiApplication | null>(null);

  // 배경 이미지가 보이지 않는 동안은 불투명하게 칠해, 캔버스 여백에 번지는 빛도 원래 색 그대로 둔다.
  // Application은 초기화를 마치면 처음 받은 자식을 다시 그려 그사이 바뀐 prop을 잃으므로 자식에 넘기지 않는다.
  useEffect(() => {
    if (app?.renderer) paintBackground(app, isTransparent);
  }, [app, isTransparent]);

  return (
    <div
      ref={hostRef}
      className="stage"
      style={{ width: STAGE_WIDTH + STAGE_BLEED * 2, marginInline: -STAGE_BLEED }}
    >
      <Application
        onInit={setApp}
        resizeTo={hostRef}
        background={canBeTransparent ? 0x000000 : COLOR.background}
        backgroundAlpha={canBeTransparent ? 0 : 1}
        autoDensity
        resolution={Math.min(window.devicePixelRatio, 2)}
      >
        <StageLayer />
      </Application>
    </div>
  );
}
