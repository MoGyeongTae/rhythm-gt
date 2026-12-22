import { useId } from "react";
import { useSettingsStore, VOLUME } from "../../store/settingsStore";

/**
 * 볼륨 슬라이더와 음소거 스위치. 수치를 누르면 음소거하고, 다시 누르면 전의 음량으로 돌아온다.
 * 스위치에 포커스가 있는 동안 화면 단축키는 useKeyDown이 Escape만 처리한다.
 */
export function VolumeSetting({ hint, className = "setting" }: { hint?: string; className?: string }) {
  const id = useId();
  const volume = useSettingsStore((state) => state.volume);
  const muted = useSettingsStore((state) => state.muted);
  const setVolume = useSettingsStore((state) => state.setVolume);
  const setMuted = useSettingsStore((state) => state.setMuted);
  const display = muted ? "음소거" : `${volume}%`;

  return (
    <div className={`${className} volume-setting`} data-muted={muted}>
      <label htmlFor={id}>볼륨</label>
      <button
        type="button"
        role="switch"
        className="mute-toggle"
        aria-label="음소거"
        aria-checked={muted}
        title={muted ? "누르면 음소거 해제" : "누르면 음소거"}
        onClick={() => setMuted(!muted)}
        // Enter를 누르고 있으면 브라우저가 click을 반복한다.
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault();
        }}
        // 마우스로 바꾼 뒤에는 단축키가 다시 화면으로 가도록 포커스를 놓는다.
        onPointerUp={(event) => event.currentTarget.blur()}
      >
        {display}
      </button>
      <input
        id={id}
        type="range"
        min={VOLUME.min}
        max={VOLUME.max}
        step={VOLUME.step}
        value={volume}
        aria-label="볼륨"
        aria-valuetext={muted ? `음소거, ${volume}%` : `${volume}%`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => setVolume(event.target.valueAsNumber)}
        onPointerUp={(event) => event.currentTarget.blur()}
      />
      {hint && <p id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}
