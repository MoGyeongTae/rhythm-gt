import { useId } from "react";

type SegmentSettingProps<T extends string> = {
  label: string;
  hint: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
};

/** 몇 가지 중 하나를 고른다. 라디오 버튼이므로 Tab은 고른 칸에 한 번만 멈추고, 방향키로 칸을 옮긴다. */
export function SegmentSetting<T extends string>({ label, hint, value, options, onChange }: SegmentSettingProps<T>) {
  const id = useId();
  return (
    <div className="setting" role="radiogroup" aria-labelledby={id} aria-describedby={`${id}-hint`}>
      <span id={id}>{label}</span>
      <div className="segment">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <p id={`${id}-hint`}>{hint}</p>
    </div>
  );
}
