import { Application, useApplication } from "@pixi/react";
import { useEffect, useRef } from "react";
import { COLOR, STAGE_BLEED, STAGE_WIDTH } from "./playfield";
import { StageView } from "./stageView";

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

export function Stage() {
  const hostRef = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={hostRef}
      className="stage"
      style={{ width: STAGE_WIDTH + STAGE_BLEED * 2, marginInline: -STAGE_BLEED }}
    >
      <Application
        resizeTo={hostRef}
        background={COLOR.background}
        autoDensity
        resolution={Math.min(window.devicePixelRatio, 2)}
      >
        <StageLayer />
      </Application>
    </div>
  );
}
