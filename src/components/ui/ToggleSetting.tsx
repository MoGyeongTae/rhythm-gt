import { useId } from "react";

type ToggleSettingProps = {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** Space와 Enter로 켜고 끈다. 포커스가 있는 동안 화면 단축키는 useKeyDown이 비켜 준다. */
export function ToggleSetting({ label, hint, checked, onChange }: ToggleSettingProps) {
  const id = useId();
  return (
    <div className="setting">
      <span id={id}>{label}</span>
      <button
        type="button"
        role="switch"
        className="toggle"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        onClick={() => onChange(!checked)}
        // Enter를 누르고 있으면 브라우저가 click을 반복한다.
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault();
        }}
        // 마우스로 바꾼 뒤에는 단축키가 다시 곡 선택으로 가도록 포커스를 놓는다.
        onPointerUp={(event) => event.currentTarget.blur()}
      >
        {checked ? "ON" : "OFF"}
      </button>
      <p id={`${id}-hint`}>{hint}</p>
    </div>
  );
}
