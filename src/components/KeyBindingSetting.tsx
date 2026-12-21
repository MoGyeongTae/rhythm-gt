import { formatLaneKeys } from "../game/laneKeys";
import { useSettingsStore } from "../store/settingsStore";
import { DialogButton } from "./DialogButton";
import { KeyBindingDialog } from "./KeyBindingDialog";

export function KeyBindingSetting({ disabled }: { disabled: boolean }) {
  const laneKeys = useSettingsStore((state) => state.laneKeys);
  return (
    <DialogButton disabled={disabled} dialog={KeyBindingDialog}>
      키 설정 <span>[{formatLaneKeys(laneKeys)}]</span>
    </DialogButton>
  );
}
