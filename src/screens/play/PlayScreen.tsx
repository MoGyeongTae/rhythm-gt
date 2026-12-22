import { useEffect, useMemo, useRef } from "react";
import { getDurationSec } from "../../charts/types";
import { JudgmentList } from "../../components/ui/JudgmentList";
import { VolumeSetting } from "../../components/ui/VolumeSetting";
import { controller } from "../../game/controller";
import { formatAccuracy } from "../../game/engine/scoring";
import { LANES } from "../../game/render/playfield";
import { Stage } from "../../game/render/Stage";
import { useKeyDown } from "../../hooks/useKeyDown";
import { useGameStore, type Round } from "../../store/gameStore";
import { useSettingsStore } from "../../store/settingsStore";
import { formatScore, formatTime } from "../../utils/format";

const exit = () => controller.exit();
const restart = () => controller.restart();
const togglePause = () => controller.togglePause();

/** 버튼이 포커스를 가져가면 이후 키 입력이 버튼으로 새므로 막는다. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

export function PlayScreen({ round: { song, chart } }: { round: Round }) {
  const isPaused = useGameStore((state) => state.isPaused);
  const stats = useGameStore((state) => state.stats);
  const durationSec = getDurationSec(song, chart);
  const progressRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);

  const laneKeys = useSettingsStore((state) => state.laneKeys);
  const isLaneR = laneKeys.includes("KeyR");
  // 점수가 바뀔 때마다 다시 렌더되므로 레인 키가 바뀔 때만 새로 만든다.
  const keys = useMemo(() => {
    const laneActions = Object.fromEntries(
      LANES.map(({ lane }) => [laneKeys[lane], () => controller.press(lane)]),
    );
    return {
      ...laneActions,
      Escape: exit,
      // R이 레인 키면 치다가 재시작되지 않도록 일시정지 중에만 재시작으로 쓴다.
      KeyR: () => {
        if (isLaneR && !useGameStore.getState().isPaused) laneActions.KeyR();
        else restart();
      },
      Space: togglePause,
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
    <main className="play">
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
        <div className="shortcuts" onMouseDown={keepFocus}>
          <button type="button" onClick={exit}>
            <kbd>ESC</kbd> 곡 선택
          </button>
          <button type="button" onClick={restart}>
            <kbd>{isLaneR && !isPaused ? "일시정지 후 R" : "R"}</kbd> 재시작
          </button>
          <button type="button" onClick={togglePause}>
            <kbd>Space</kbd> {isPaused ? "계속하기" : "일시정지"}
          </button>
        </div>
      </section>

      <div className="play-stage">
        <Stage />
        {isPaused && (
          <div className="pause">
            <div className="pause-message" role="status">
              <strong>일시정지</strong>
              <span>Space를 누르면 이어서 재생합니다</span>
            </div>
            {/* 재개하면 사라지므로 포커스가 남아 레인 입력을 가로채지 않는다. */}
            <VolumeSetting className="setting pause-volume" />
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
