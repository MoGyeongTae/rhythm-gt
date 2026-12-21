import { useRef, useState } from "react";
import { formatLaneKeys } from "../game/laneKeys";
import { useSettingsStore } from "../store/settingsStore";
import { KeyBindingDialog } from "./KeyBindingDialog";

/** 포커스가 있을 때 Enter는 useKeyDown이 비켜 주어 곡을 시작하지 않고 대화상자를 연다. */
export function KeyBindingSetting({ disabled }: { disabled: boolean }) {
  const laneKeys = useSettingsStore((state) => state.laneKeys);
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="key-setting"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => setIsOpen(true)}
        // 닫기 버튼에서 Enter를 누르고 있으면 돌아온 포커스가 대화상자를 다시 연다.
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault();
        }}
      >
        키 설정 <span>[{formatLaneKeys(laneKeys)}]</span>
      </button>
      {isOpen && (
        <KeyBindingDialog
          onClose={() => {
            setIsOpen(false);
            buttonRef.current?.focus();
          }}
        />
      )}
    </>
  );
}
