import { DialogButton } from "../../components/ui/DialogButton";
import { formatLaneKeys } from "../../game/engine/laneKeys";
import { useSettingsStore } from "../../store/settingsStore";
import { KeyBindingDialog } from "./KeyBindingDialog";

export function KeyBindingSetting({ disabled }: { disabled: boolean }) {
  const laneKeys = useSettingsStore((state) => state.laneKeys);
  return (
    <DialogButton disabled={disabled} dialog={(onClose) => <KeyBindingDialog onClose={onClose} />}>
      키 설정 <span>[{formatLaneKeys(laneKeys)}]</span>
    </DialogButton>
  );
}
