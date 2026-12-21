import { useEffect, useId, useRef, useState } from "react";
import { Calibrator } from "../../game/calibrator";
import {
  COUNT_IN_BEATS,
  INITIAL_PROGRESS,
  MEASURED_BEATS,
  medianError,
  MIN_TAPS,
  type CalibrationProgress,
} from "../../game/engine/calibration";
import { formatLaneKeys } from "../../game/engine/laneKeys";
import { useModalDialog } from "../../hooks/useModalDialog";
import { OFFSET, snapOffset, useSettingsStore } from "../../store/settingsStore";
import { formatOffset } from "../../utils/format";

type Phase =
  | { name: "ready"; wasHidden: boolean }
  | { name: "running"; progress: CalibrationProgress }
  /** medianMs가 null이면 탭이 모자란 것이다. */
  | { name: "done"; tapCount: number; medianMs: number | null };

export function CalibrationDialog({ onClose }: { onClose: () => void }) {
  const offsetMs = useSettingsStore((state) => state.offsetMs);
  const setOffset = useSettingsStore((state) => state.setOffset);
  const laneKeys = useSettingsStore((state) => state.laneKeys);
  const [calibrator] = useState(() => new Calibrator());
  const [phase, setPhase] = useState<Phase>({ name: "ready", wasHidden: false });
  const primaryRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  const { dialogRef, close } = useModalDialog({
    onKeyDown: (event) => {
      const isSpace = event.code === "Space";
      // 측정이 끝난 뒤에도 이어서 치던 Space가 버튼을 누르지 않게 한다. 버튼은 Enter로 누른다.
      if (isSpace) event.preventDefault();
      if (phase.name !== "running" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!isSpace && !laneKeys.includes(event.code)) return;
      event.preventDefault();
      if (!event.repeat) calibrator.tap();
    },
    onKeyUp: (event) => {
      // Firefox는 keydown을 막아도 Space를 뗄 때 버튼을 누른다.
      if (event.code === "Space") event.preventDefault();
    },
  });

  const start = () => {
    setPhase({ name: "running", progress: INITIAL_PROGRESS });
    calibrator.start({
      onProgress: (progress) => setPhase({ name: "running", progress }),
      onFinish: (errors) =>
        setPhase({ name: "done", tapCount: errors.length, medianMs: medianError(errors) }),
    });
  };

  useEffect(() => () => calibrator.dispose(), [calibrator]);

  const isRunning = phase.name === "running";
  useEffect(() => {
    if (!isRunning) {
      primaryRef.current?.focus();
      return;
    }
    // 누르던 시작 버튼이 사라지므로 포커스를 대화상자로 옮긴다.
    dialogRef.current?.focus();
    const onVisibilityChange = () => {
      if (!document.hidden) return;
      calibrator.stop();
      setPhase({ name: "ready", wasHidden: true });
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [isRunning, calibrator, dialogRef]);

  const recommended = phase.name === "done" && phase.medianMs !== null ? snapOffset(phase.medianMs) : null;

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      onCancel={(event) => event.preventDefault()}
      onClose={onClose}
    >
      <h2 id={`${id}-title`}>싱크 보정</h2>

      <div className="calibration">
        {phase.name === "ready" && (
          <>
            <p className="label">현재 오프셋</p>
            <p className="calibration-value">{formatOffset(offsetMs)}</p>
          </>
        )}
        {phase.name === "running" && <Progress {...phase.progress} />}
        {phase.name === "done" && (
          <>
            <p className="label">{recommended === null ? "측정한 탭" : "권장 오프셋"}</p>
            <p className="calibration-value">
              {recommended === null ? `${phase.tapCount} / ${MEASURED_BEATS}` : formatOffset(recommended)}
            </p>
          </>
        )}
      </div>

      <p id={`${id}-message`} className="dialog-message" role="status">
        {phase.name === "ready" && (
          <>
            {phase.wasHidden && "탭이 숨겨져 측정을 멈췄습니다. 다시 시작하세요. "}
            낮은 소리 {COUNT_IN_BEATS}번 뒤 높은 소리 {MEASURED_BEATS}번이 나옵니다. 높은 소리에 맞춰 Space나
            레인 키({formatLaneKeys(laneKeys)})를 누르세요.
          </>
        )}
        {phase.name === "running" && "화면보다 소리에 맞춰 누르세요."}
        {phase.name === "done" &&
          (phase.medianMs === null
            ? `탭이 ${MIN_TAPS}번 이상 잡혀야 합니다. 높은 소리에 맞춰 다시 측정하세요.`
            : `탭 ${phase.tapCount}번의 중앙값 ${formatOffset(phase.medianMs)}를 설정 단위(${OFFSET.step} ms)와 범위(±${OFFSET.max} ms)에 맞춘 값입니다.`)}
      </p>

      <footer>
        <button type="button" className="button" onClick={close}>
          취소 (ESC)
        </button>
        {phase.name === "ready" && (
          <button ref={primaryRef} type="button" className="button button-primary" onClick={start}>
            측정 시작
          </button>
        )}
        {phase.name === "done" && (
          <button
            ref={recommended === null ? primaryRef : undefined}
            type="button"
            className={recommended === null ? "button button-primary" : "button"}
            onClick={start}
          >
            다시 측정
          </button>
        )}
        {recommended !== null && (
          <button
            ref={primaryRef}
            type="button"
            className="button button-primary"
            onClick={() => {
              setOffset(recommended);
              close();
            }}
          >
            {formatOffset(recommended)} 적용하기
          </button>
        )}
      </footer>
    </dialog>
  );
}

function Progress({ beat, hits }: CalibrationProgress) {
  const current = beat - COUNT_IN_BEATS;
  const isCountIn = current < 0;
  return (
    <>
      <p className="calibration-head label">
        <span>{isCountIn ? "준비" : "측정 중"}</span>
        <span>탭 {hits.filter(Boolean).length}</span>
      </p>
      {/* key가 바뀔 때마다 펄스 애니메이션을 다시 시작한다. */}
      <p key={beat} className="calibration-value calibration-pulse" data-count-in={isCountIn || undefined}>
        {isCountIn ? Math.min(COUNT_IN_BEATS, -current) : current + 1}
      </p>
      <div className="calibration-cells" aria-hidden="true">
        {hits.map((isHit, index) => (
          <span key={index} data-hit={isHit || undefined} data-current={index === current || undefined} />
        ))}
      </div>
    </>
  );
}
