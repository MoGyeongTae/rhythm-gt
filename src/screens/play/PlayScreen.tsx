import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { getDurationSec } from "../../charts/types";
import { BackgroundDimSetting } from "../../components/ui/BackgroundDimSetting";
import { JudgmentList } from "../../components/ui/JudgmentList";
import { VolumeSetting } from "../../components/ui/VolumeSetting";
import { controller } from "../../game/controller";
import { formatAccuracy } from "../../game/engine/scoring";
import { LANES, deckMargin } from "../../game/render/playfield";
import { Stage } from "../../game/render/Stage";
import { COLOR, cssColor } from "../../game/render/stageStyle";
import { useKeyDown } from "../../hooks/useKeyDown";
import { useGameStore, type Round } from "../../store/gameStore";
import { BACKGROUND_DIM, useSettingsStore } from "../../store/settingsStore";
import { formatScore, formatTime } from "../../utils/format";
import { Backdrop } from "./Backdrop";

const exit = () => controller.exit();
const restart = () => controller.restart();
const togglePause = () => controller.togglePause();
const ignore = () => {};

/**
 * 메뉴의 밝은 톤이 새지 않도록, 함께 쓰는 버튼과 슬라이더가 읽는 색을 모두 스테이지의 색으로 다시 정한다.
 * 스테이지와 HUD가 같은 상수를 쓰도록 CSS가 아니라 여기서 넣는다.
 */
const PLAY_COLORS = {
  "--bg": cssColor(COLOR.background),
  "--surface": cssColor(COLOR.deck),
  "--text": cssColor(COLOR.text),
  "--muted": cssColor(COLOR.muted),
  "--muted-on-image": cssColor(COLOR.mutedOnImage),
  "--accent": cssColor(COLOR.cobalt),
  "--hairline": cssColor(COLOR.hairline),
  "--primary": cssColor(COLOR.cobaltDeep),
  "--primary-text": cssColor(COLOR.white),
  "--primary-hover": cssColor(COLOR.cobalt),
} as CSSProperties;

/** 버튼이 포커스를 가져가면 이후 키 입력이 버튼으로 새므로 막는다. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

export function PlayScreen({ round: { song, chart } }: { round: Round }) {
  /** 재개 카운트다운 동안에는 메뉴를 걷고 멈춘 스테이지를 보여 준다. */
  const isMenuOpen = useGameStore((state) => state.isPaused && !state.isResuming);
  const stats = useGameStore((state) => state.stats);
  const durationSec = getDurationSec(song, chart);
  const rootRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);

  /** 그림뿐인 내장 재킷은 배경으로 쓰지 않는다. */
  const hasImage = song.jacket.type !== "preset";
  const isBackdropOn = useSettingsStore((state) => state.backgroundDim < BACKGROUND_DIM.max);
  const [isBackdropVisible, setIsBackdropVisible] = useState(false);

  const laneKeys = useSettingsStore((state) => state.laneKeys);
  const judgeLinePercent = useSettingsStore((state) => state.judgeLinePercent);
  const lanePosition = useSettingsStore((state) => state.lanePosition);
  const isLaneR = laneKeys.includes("KeyR");
  // 점수가 바뀔 때마다 다시 렌더되므로 레인 키가 바뀔 때만 새로 만든다.
  const keys = useMemo(() => {
    const laneActions = Object.fromEntries(
      LANES.map(({ lane }) => [laneKeys[lane], () => controller.press(lane)]),
    );
    return {
      ...laneActions,
      // 누르고 있어도 useKeyDown이 반복 입력을 버리므로 한 번만 바뀐다.
      Escape: togglePause,
      // R이 레인 키면 치다가 재시작되지 않도록 일시정지 메뉴에서만 재시작으로 쓴다. 재개 카운트다운 중에는 미리 누르는 레인 입력이다.
      KeyR: () => {
        const { isPaused, isResuming } = useGameStore.getState();
        if (isLaneR && (!isPaused || isResuming)) laneActions.KeyR();
        else restart();
      },
      // 예전 일시정지 키는 아무 일도 하지 않는다. 일시정지 메뉴 버튼도 Space가 아니라 Enter로 누른다.
      Space: ignore,
    };
  }, [laneKeys, isLaneR]);

  useKeyDown(keys);

  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => {
      for (const { lane } of LANES) {
        if (laneKeys[lane] === event.code) controller.release(lane);
      }
    };
    const onBlur = () => controller.blur();
    const onVisibilityChange = () => {
      if (document.hidden) controller.pause();
    };
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [laneKeys]);

  // 창 크기가 바뀌거나 화면을 당겨 .play 바깥이 드러나도 메뉴의 밝은 배경이 보이지 않게 한다.
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.background = cssColor(COLOR.background);
    return () => {
      style.background = "";
    };
  }, []);

  // 옆 패널의 아래 끝을 캔버스와 같은 식으로 구한 기어 데크 하단에 맞춘다.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () =>
      root.style.setProperty("--deck-margin", `${deckMargin(root.clientHeight, judgeLinePercent)}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, [judgeLinePercent]);

  // 매 프레임 바뀌는 값은 React 렌더를 거치지 않고 바로 쓴다.
  useEffect(() => {
    let frameId = 0;
    const update = () => {
      frameId = requestAnimationFrame(update);
      const time = Math.min(durationSec, Math.max(0, controller.songTime));
      if (progressRef.current) progressRef.current.style.scale = `${time / durationSec} 1`;
      if (timeRef.current) timeRef.current.textContent = formatTime(time);
    };
    update();
    return () => cancelAnimationFrame(frameId);
  }, [durationSec]);

  return (
    <main
      ref={rootRef}
      className="play"
      style={PLAY_COLORS}
      data-lane={lanePosition}
      data-backdrop={isBackdropVisible}
    >
      {hasImage && isBackdropOn && (
        <Backdrop key={song.id} jacket={song.jacket} onVisibleChange={setIsBackdropVisible} />
      )}
      <div ref={progressRef} className="progress" />

      <section className="play-side play-info" aria-label="곡 정보">
        <div>
          <h1>{song.title}</h1>
          <p>
            {chart.name} {chart.level}&emsp;{Math.round(song.bpm)} BPM
          </p>
          <p className="play-time">
            <span ref={timeRef}>0:00</span> / {formatTime(durationSec)}
          </p>
        </div>
        {/* 일시정지 중에는 메뉴 버튼으로 조작하므로 자리만 남기고 숨긴다. */}
        <div className="shortcuts" onMouseDown={keepFocus} data-paused={isMenuOpen}>
          <button type="button" onClick={togglePause}>
            <kbd>ESC</kbd> 일시정지
          </button>
          <button type="button" onClick={restart}>
            <kbd>{isLaneR ? "일시정지 후 R" : "R"}</kbd> 재시작
          </button>
        </div>
      </section>

      <div className="play-stage">
        <Stage canBeTransparent={hasImage} isTransparent={isBackdropVisible} />
        {isMenuOpen && (
          <div className="pause">
            <div className="pause-panel">
              <div className="pause-message" role="status">
                <strong>일시정지</strong>
                <span>Esc를 누르면 3초 뒤 이어집니다</span>
              </div>
              {/* 재개하면 사라지므로 포커스가 남아 레인 입력을 가로채지 않는다. */}
              <div className="pause-settings">
                <VolumeSetting />
                {hasImage && <BackgroundDimSetting keepsFocus={false} />}
              </div>
              {/* 마우스로 눌러도 포커스를 가져가지 않는다. Tab으로 옮긴 뒤 Enter로도 누를 수 있다. */}
              <div className="pause-menu" onMouseDown={keepFocus}>
                <button type="button" className="button button-primary" onClick={togglePause}>
                  계속하기 <kbd>Esc</kbd>
                </button>
                <button type="button" className="button" onClick={restart}>
                  다시 시작 <kbd>R</kbd>
                </button>
                <button type="button" className="button" onClick={exit}>
                  곡 선택으로
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <section className="play-side play-score" aria-label="점수">
        <div>
          <p className="label">Score</p>
          <p className="score">{formatScore(stats.score)}</p>
          <p className="label">정확도</p>
          <p className="accuracy">{formatAccuracy(stats.accuracy)}%</p>
        </div>
        <JudgmentList counts={stats.counts} />
      </section>
    </main>
  );
}
