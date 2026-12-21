import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import type { Lane } from "../charts/types";
import {
  assignLaneKey,
  DEFAULT_LANE_KEYS,
  formatKeyCode,
  formatLaneKeys,
  isLaneKeyAllowed,
  LANE_KEY_PRESETS,
  type LaneKeys,
} from "../game/laneKeys";
import { LANES } from "../game/playfield";
import { useSettingsStore } from "../store/settingsStore";

const IDLE_MESSAGE = "바꿀 레인을 선택하세요.";
const BLOCKED_MESSAGE = "이 키는 쓸 수 없습니다. 글자, 숫자, 기호 키를 누르세요.";

export function KeyBindingDialog({ onClose }: { onClose: () => void }) {
  const laneKeys = useSettingsStore((state) => state.laneKeys);
  const setLaneKeys = useSettingsStore((state) => state.setLaneKeys);
  /** 키 입력을 기다리는 레인 */
  const [waitingLane, setWaitingLane] = useState<Lane | null>(null);
  const [message, setMessage] = useState(IDLE_MESSAGE);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();

  const close = () => dialogRef.current?.close();

  const wait = (lane: Lane) => {
    setWaitingLane(lane);
    setMessage(`LANE ${lane + 1}에 쓸 키를 누르세요. ESC로 취소합니다.`);
  };

  const stopWaiting = (nextMessage = IDLE_MESSAGE) => {
    setWaitingLane(null);
    setMessage(nextMessage);
  };

  const applyAll = (keys: LaneKeys) => {
    setLaneKeys(keys);
    stopWaiting(`${formatLaneKeys(keys)} 키를 적용했습니다.`);
  };

  const assign = (lane: Lane, code: string) => {
    const other = laneKeys.indexOf(code);
    setLaneKeys(assignLaneKey(laneKeys, lane, code));
    stopWaiting(
      other === -1 || other === lane
        ? `LANE ${lane + 1}에 ${formatKeyCode(code)} 키를 적용했습니다.`
        : `LANE ${lane + 1}과 LANE ${other + 1}의 키를 서로 바꿨습니다.`,
    );
  };

  /** 브라우저 주소창으로 빠지지 않도록 대화상자 안에서만 돈다. */
  const moveFocus = (delta: 1 | -1) => {
    const buttons = Array.from(dialogRef.current?.querySelectorAll("button") ?? []);
    const index = buttons.findIndex((button) => button === document.activeElement);
    const next = index === -1 && delta === -1 ? -1 : index + delta;
    buttons.at(next % buttons.length)?.focus();
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    // 포커스가 어디에 있든 뒤쪽 화면의 단축키까지 가지 않게 한다.
    event.stopPropagation();

    const isAllowed = isLaneKeyAllowed(event.code);
    // Ctrl+R 같은 브라우저 단축키는 그대로 둔다.
    if (isAllowed && (event.ctrlKey || event.metaKey || event.altKey)) return;

    if (event.code === "Escape") {
      event.preventDefault();
      if (event.repeat) return;
      if (waitingLane === null) close();
      else stopWaiting();
    } else if (waitingLane !== null) {
      event.preventDefault();
      if (event.repeat) return;
      if (isAllowed) assign(waitingLane, event.code);
      else setMessage(BLOCKED_MESSAGE);
    } else if (event.code === "Tab") {
      event.preventDefault();
      moveFocus(event.shiftKey ? -1 : 1);
    } else if (event.repeat && (event.code === "Enter" || event.code === "NumpadEnter")) {
      // 대화상자를 연 Enter를 계속 누르고 있어도 첫 레인이 눌리지 않게 한다.
      event.preventDefault();
    }
  });

  const onKeyUp = useEffectEvent((event: KeyboardEvent) => {
    // Firefox는 keydown을 막아도 Space를 뗄 때 버튼을 누른다.
    if (waitingLane !== null) event.preventDefault();
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();

    const handleKeyDown = (event: KeyboardEvent) => onKeyDown(event);
    const handleKeyUp = (event: KeyboardEvent) => onKeyUp(event);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="key-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      // ESC는 위에서 처리한다. 브라우저가 대기 취소와 닫기를 한꺼번에 하지 않게 한다.
      onCancel={(event) => event.preventDefault()}
      onClose={onClose}
    >
      <h2 id={`${id}-title`}>키 설정</h2>

      <div className="key-slots">
        {LANES.map(({ lane }) => {
          const isWaiting = lane === waitingLane;
          return (
            <button
              key={lane}
              type="button"
              className="key-slot"
              data-waiting={isWaiting || undefined}
              onClick={() => wait(lane)}
            >
              <span className="label">LANE {lane + 1}</span>{" "}
              <strong>{isWaiting ? "입력 대기" : formatKeyCode(laneKeys[lane])}</strong>
            </button>
          );
        })}
      </div>

      <p id={`${id}-message`} className="key-message" role="status">
        {message}
      </p>

      <div className="key-presets" role="group" aria-label="프리셋">
        {LANE_KEY_PRESETS.map((preset) => (
          <button
            key={preset.join()}
            type="button"
            className="button"
            aria-pressed={preset.join() === laneKeys.join()}
            onClick={() => applyAll(preset)}
          >
            {formatLaneKeys(preset)}
          </button>
        ))}
      </div>

      <footer>
        <button type="button" className="button" onClick={() => applyAll(DEFAULT_LANE_KEYS)}>
          기본값 복원
        </button>
        <button type="button" className="button button-primary" onClick={close}>
          닫기
        </button>
      </footer>
    </dialog>
  );
}
