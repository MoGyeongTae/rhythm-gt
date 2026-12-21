import { DIFFICULTIES, SONGS } from "../../charts/catalog";
import { DialogButton } from "../../components/ui/DialogButton";
import { RangeSetting } from "../../components/ui/RangeSetting";
import { ToggleSetting } from "../../components/ui/ToggleSetting";
import { controller } from "../../game/controller";
import { calcRank, formatAccuracy } from "../../game/engine/scoring";
import { useKeyDown } from "../../hooks/useKeyDown";
import { useGameStore } from "../../store/gameStore";
import { recordKey, useRecordStore, type BestRecord } from "../../store/recordStore";
import { OFFSET, SPEED, useSettingsStore } from "../../store/settingsStore";
import { formatIndex, formatOffset, formatTime } from "../../utils/format";
import { CalibrationDialog } from "./CalibrationDialog";
import { Jacket } from "./Jacket";
import { KeyBindingSetting } from "./KeyBindingSetting";

function formatRank({ accuracy, mark }: BestRecord) {
  const rank = calcRank(accuracy, mark);
  return mark ? `${rank} · ${mark}` : rank;
}

export function SelectScreen() {
  const { songIndex, difficulty, isLoading, error, selectSong, selectDifficulty } = useGameStore();
  const { speed, offsetMs, hitSound, showFastSlow, setSpeed, setOffset, setHitSound, setShowFastSlow } =
    useSettingsStore();
  const song = SONGS[songIndex];
  const best = useRecordStore((state) => state.records[recordKey(song, difficulty)]);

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
        <ol>
          {SONGS.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                className="track"
                aria-current={index === songIndex}
                disabled={isLoading}
                onClick={() => selectSong(index)}
              >
                <span className="track-index">{formatIndex(index)}</span>
                <span className="track-title">{item.title}</span>
                <span>{Math.round(item.bpm)} BPM</span>
                <span>{formatTime(item.durationSec)}</span>
              </button>
            </li>
          ))}
        </ol>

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
          <ToggleSetting
            label="타격음"
            hint="키를 누를 때 나는 짧은 소리"
            checked={hitSound}
            onChange={setHitSound}
          />
          <ToggleSetting
            label="FAST / SLOW 표시"
            hint="입력이 빨랐는지 늦었는지 판정 아래에 표시"
            checked={showFastSlow}
            onChange={setShowFastSlow}
          />
        </div>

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

      <section className="select-detail" aria-label="선택한 곡">
        <Jacket song={song} />

        <div className="tabs" role="group" aria-label="난이도">
          {DIFFICULTIES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === difficulty}
              disabled={isLoading}
              onClick={() => selectDifficulty(item)}
            >
              {item} <span>{song.difficulties[item].level}</span>
            </button>
          ))}
        </div>

        <dl className="facts">
          <div>
            <dt>노트 수</dt>
            <dd>{song.difficulties[difficulty].notes.length}</dd>
          </div>
          <div>
            <dt>최고 정확도</dt>
            <dd>{best ? `${formatAccuracy(best.accuracy)}%` : "–"}</dd>
          </div>
          <div>
            <dt>최고 랭크</dt>
            <dd>{best ? formatRank(best) : "–"}</dd>
          </div>
        </dl>

        <button type="button" className="button button-primary" disabled={isLoading} onClick={start}>
          {isLoading ? "음원 준비 중" : "START PLAY (Enter)"}
        </button>
        <p className="select-error" role="alert">
          {error}
        </p>
      </section>
    </main>
  );
}
