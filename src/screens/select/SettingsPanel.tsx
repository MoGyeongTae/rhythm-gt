import { RangeSetting } from "../../components/ui/RangeSetting";
import { ToggleSetting } from "../../components/ui/ToggleSetting";
import { VolumeSetting } from "../../components/ui/VolumeSetting";
import { OFFSET, SPEED, useSettingsStore } from "../../store/settingsStore";
import { formatOffset } from "../../utils/format";

export function SettingsPanel() {
  const {
    speed,
    offsetMs,
    hitSound,
    showFastSlow,
    previewAudio,
    setSpeed,
    setOffset,
    setHitSound,
    setShowFastSlow,
    setPreviewAudio,
  } = useSettingsStore();
  return (
    <div className="settings">
      <RangeSetting
        label="배속"
        hint="노트가 내려오는 속도"
        display={`${speed.toFixed(2)}x`}
        value={speed}
        min={SPEED.min}
        max={SPEED.max}
        step={SPEED.step}
        onChange={setSpeed}
      />
      <RangeSetting
        label="오프셋"
        hint="입력이 늦게 잡히면 +, 빠르게 잡히면 −"
        display={formatOffset(offsetMs)}
        value={offsetMs}
        min={OFFSET.min}
        max={OFFSET.max}
        step={OFFSET.step}
        onChange={setOffset}
      />
      <VolumeSetting hint="모든 소리의 크기" />
      <div className="settings-toggles">
        <ToggleSetting
          label="타격음"
          hint="키를 누를 때 나는 짧은 소리"
          checked={hitSound}
          onChange={setHitSound}
        />
        <ToggleSetting
          label="FAST / SLOW 표시"
          hint="입력이 빨랐는지 늦었는지 표시"
          checked={showFastSlow}
          onChange={setShowFastSlow}
        />
        <ToggleSetting
          label="미리듣기"
          hint="고른 곡의 하이라이트 재생"
          checked={previewAudio}
          onChange={setPreviewAudio}
        />
      </div>
    </div>
  );
}
