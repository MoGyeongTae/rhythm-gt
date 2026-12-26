import { useEffect, useState } from "react";
import { DialogButton } from "../../components/ui/DialogButton";
import { controller } from "../../game/controller";
import { useKeyDown } from "../../hooks/useKeyDown";
import { getSelection, useGameStore } from "../../store/gameStore";
import { loadPlayScreen } from "../play/loadPlayScreen";
import { toggleFavorite } from "./favoriteActions";
import { ImportStatus } from "./ImportStatus";
import { SelectHeader } from "./SelectHeader";
import { SettingsDialog } from "./SettingsDialog";
import { SettingsSummary } from "./SettingsSummary";
import { SongDetail } from "./SongDetail";
import { SongFilterTabs } from "./SongFilterTabs";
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
    KeyF: () => {
      const { song } = getSelection();
      if (song) toggleFavorite(song.id);
    },
    Escape: () => {
      if (isLoading) controller.exit();
    },
  });

  const settingsDialog = (onClose: () => void) => (
    <SettingsDialog onClose={onClose} onCalibratingChange={setIsCalibrating} />
  );

  return (
    <main className="select">
      <SelectHeader>
        <DialogButton className="head-button" disabled={isLoading} dialog={settingsDialog}>
          설정
        </DialogButton>
      </SelectHeader>

      <div className="select-body">
        <SongDetail onStart={start} />
        <section className="select-list" aria-label="곡 목록">
          <div className="filter-bar">
            <SongFilterTabs />
            <p className="select-keys">↑↓ 선택 · ←→ 난이도 · F 즐겨찾기</p>
          </div>
          <TrackList />
          <ImportStatus />
        </section>
      </div>

      <SettingsSummary disabled={isLoading} dialog={settingsDialog} />
    </main>
  );
}
