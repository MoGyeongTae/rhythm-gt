import type { ReactNode } from "react";
import { DialogButton } from "../../components/ui/DialogButton";
import { formatLaneKeys } from "../../game/engine/laneKeys";
import { useSettingsStore } from "../../store/settingsStore";
import { formatOffset, formatSpeed } from "../../utils/format";

type SettingsSummaryProps = {
  disabled: boolean;
  dialog: (onClose: () => void) => ReactNode;
};

/** 지금 설정을 한 줄로 보여 주고, 누르면 설정 창을 연다. */
export function SettingsSummary({ disabled, dialog }: SettingsSummaryProps) {
  const { speed, offsetMs, volume, muted, laneKeys, judgeLinePercent } = useSettingsStore();
  const speedText = formatSpeed(speed);
  const offsetText = formatOffset(offsetMs);
  const volumeText = muted ? "음소거" : `${volume}%`;
  const keysText = formatLaneKeys(laneKeys);

  return (
    <DialogButton
      className="settings-summary"
      label={`설정 열기: 배속 ${speedText}, 오프셋 ${offsetText}, 볼륨 ${volumeText}, 레인 키 ${keysText}, 판정선 ${judgeLinePercent}%`}
      disabled={disabled}
      dialog={dialog}
    >
      <span className="settings-summary-values">
        <strong>{speedText}</strong>
        {["", offsetText, volumeText, keysText, `판정선 ${judgeLinePercent}%`].join(" · ")}
      </span>
      <span>설정 열기 ›</span>
    </DialogButton>
  );
}
