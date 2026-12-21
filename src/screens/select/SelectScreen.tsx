import { DIFFICULTIES } from "../../charts/catalog";
import { DialogButton } from "../../components/ui/DialogButton";
import { controller } from "../../game/controller";
import { useKeyDown } from "../../hooks/useKeyDown";
import { useGameStore } from "../../store/gameStore";
import { CalibrationDialog } from "./CalibrationDialog";
import { KeyBindingSetting } from "./KeyBindingSetting";
import { SettingsPanel } from "./SettingsPanel";
import { SongDetail } from "./SongDetail";
import { TrackList } from "./TrackList";

export function SelectScreen() {
  const { songIndex, difficulty, isLoading, selectSong, selectDifficulty } = useGameStore();

  const moveDifficulty = (delta: number) => {
    const next = DIFFICULTIES[DIFFICULTIES.indexOf(difficulty) + delta];
    if (next) selectDifficulty(next);
  };
  const start = () => void controller.start();

  useKeyDown({
    ArrowUp: () => selectSong(songIndex - 1),
    ArrowDown: () => selectSong(songIndex + 1),
    ArrowLeft: () => moveDifficulty(-1),
    ArrowRight: () => moveDifficulty(1),
    Enter: start,
    NumpadEnter: start,
    Escape: () => {
      if (isLoading) controller.exit();
    },
  });

  return (
    <main className="select">
      <section className="select-list" aria-label="곡 목록">
        <h1>rhythm-gt</h1>
        <TrackList />
        <SettingsPanel />
        <div className="select-foot">
          <div className="select-actions">
            <KeyBindingSetting disabled={isLoading} />
            <DialogButton disabled={isLoading} dialog={CalibrationDialog}>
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
