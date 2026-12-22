import { useId } from "react";

type ToggleSettingProps = {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** Space와 Enter로 켜고 끈다. */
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
      >
        {checked ? "ON" : "OFF"}
      </button>
      <p id={`${id}-hint`}>{hint}</p>
    </div>
  );
}
