import { useId } from "react";

type RangeSettingProps = {
  label: string;
  hint?: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  /** 마우스로 바꾼 뒤에도 포커스를 남긴다. 뒤쪽 단축키가 살아 있는 화면에서는 끈다. */
  keepsFocus?: boolean;
  onChange: (value: number) => void;
};

export function RangeSetting({
  label,
  hint,
  value,
  display,
  min,
  max,
  step,
  keepsFocus = true,
  onChange,
}: RangeSettingProps) {
  const id = useId();
  return (
    <div className="setting">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{display}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        onPointerUp={(event) => {
          if (!keepsFocus) event.currentTarget.blur();
        }}
      />
      {hint && <p id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}
