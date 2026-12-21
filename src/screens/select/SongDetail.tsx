import { DIFFICULTIES, SONGS } from "../../charts/catalog";
import { calcRank, formatAccuracy } from "../../game/engine/scoring";
import { useGameStore } from "../../store/gameStore";
import { recordKey, useRecordStore, type BestRecord } from "../../store/recordStore";
import { Jacket } from "./Jacket";

function formatRank({ accuracy, mark }: BestRecord) {
  const rank = calcRank(accuracy, mark);
  return mark ? `${rank} · ${mark}` : rank;
}

export function SongDetail({ onStart }: { onStart: () => void }) {
  const { songIndex, difficulty, isLoading, error, selectDifficulty } = useGameStore();
  const song = SONGS[songIndex];
  const best = useRecordStore((state) => state.records[recordKey(song, difficulty)]);

  return (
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

      <button type="button" className="button button-primary" disabled={isLoading} onClick={onStart}>
        {isLoading ? "음원 준비 중" : "START PLAY (Enter)"}
      </button>
      <p className="select-error" role="alert">
        {error}
      </p>
    </section>
  );
}
