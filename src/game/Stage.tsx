import { Application, useApplication } from "@pixi/react";
import { useEffect, useRef } from "react";
import { COLOR, STAGE_WIDTH } from "./playfield";
import { StageView } from "./stageView";

function StageLayer() {
  const { app, isInitialised } = useApplication();

  useEffect(() => {
    // StrictMode에서는 비동기 초기화가 끝나기 전에 먼저 렌더된다.
    if (!isInitialised) return;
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
    <div ref={hostRef} className="stage" style={{ width: STAGE_WIDTH }}>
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
