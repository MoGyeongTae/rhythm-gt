import { useEffect, useState } from "react";
import { DialogButton } from "../../components/ui/DialogButton";
import { controller } from "../../game/controller";
import { useKeyDown } from "../../hooks/useKeyDown";
import { useGameStore } from "../../store/gameStore";
import { loadPlayScreen } from "../play/loadPlayScreen";
import { CalibrationDialog } from "./CalibrationDialog";
import { ImportPanel } from "./ImportPanel";
import { KeyBindingSetting } from "./KeyBindingSetting";
import { SettingsPanel } from "./SettingsPanel";
import { SongDetail } from "./SongDetail";
import { TrackList } from "./TrackList";
import { usePreview } from "./usePreview";

export function SelectScreen() {
  const { isLoading, moveSong, moveChart } = useGameStore();
  const [isCalibrating, setIsCalibrating] = useState(false);
  const start = () => void controller.start(loadPlayScreen);

  // 싱크 보정은 클릭 소리만 들려야 한다.
  usePreview({ isBlocked: isCalibrating });

  // 곡을 고르는 동안 미리 받는다. 실패는 시작할 때 다시 받으면서 알린다.
  useEffect(() => {
    loadPlayScreen().catch(() => {});
  }, []);

  useKeyDown({
    ArrowUp: () => moveSong(-1),
    ArrowDown: () => moveSong(1),
    ArrowLeft: () => moveChart(-1),
    ArrowRight: () => moveChart(1),
    Enter: start,
    NumpadEnter: start,
    Escape: () => {
      if (isLoading) controller.exit();
    },
  });

  return (
    <main className="select">
      <section className="select-list" aria-label="곡 목록">
        <ImportPanel />
        <TrackList />
        <SettingsPanel />
        <div className="select-foot">
          <div className="select-actions">
            <KeyBindingSetting disabled={isLoading} />
            <DialogButton
              disabled={isLoading}
              dialog={(onClose) => <CalibrationDialog onClose={onClose} />}
              onOpenChange={setIsCalibrating}
            >
              싱크 보정
            </DialogButton>
          </div>
          <p>↑ ↓ 곡 선택&emsp;← → 난이도&emsp;Enter 시작</p>
        </div>
      </section>

      <SongDetail onStart={start} />
    </main>
  );
}
