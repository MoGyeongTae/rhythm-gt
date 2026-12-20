import { useId } from "react";

type RangeSettingProps = {
  label: string;
  hint: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

export function RangeSetting({ label, hint, value, display, min, max, step, onChange }: RangeSettingProps) {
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
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        // 마우스로 조절한 뒤에는 방향키가 다시 곡 선택으로 가도록 포커스를 놓는다.
        onPointerUp={(event) => event.currentTarget.blur()}
      />
      <p id={`${id}-hint`}>{hint}</p>
    </div>
  );
}
