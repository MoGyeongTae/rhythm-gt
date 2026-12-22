import { getNoteCount } from "../../charts/types";
import { formatAccuracy } from "../../game/engine/scoring";
import { useGameStore, useSelection } from "../../store/gameStore";
import { formatBestRank, recordKey, useRecordStore } from "../../store/recordStore";
import { DifficultySelect } from "./DifficultySelect";
import { Jacket } from "./Jacket";

export function SongDetail({ onStart }: { onStart: () => void }) {
  const { song, chart } = useSelection();
  const { isLoading, error } = useGameStore();
  const records = useRecordStore((state) => state.records);

  if (!song) return null;
  const best = chart && records[recordKey(song, chart)];

  return (
    <section className="select-detail" aria-label="선택한 곡">
      <Jacket key={song.id} song={song} />

      {/* 곡이 바뀌면 드롭다운을 닫고 다시 잰다. 형제인 재킷과 key가 겹치지 않게 한다. */}
      <DifficultySelect key={`difficulty:${song.id}`} song={song} chart={chart} />

      <dl className="facts">
        <div>
          <dt>노트 수</dt>
          <dd>{chart ? getNoteCount(chart) : "–"}</dd>
        </div>
        <div>
          <dt>최고 정확도</dt>
          <dd>{best ? `${formatAccuracy(best.accuracy)}%` : "–"}</dd>
        </div>
        <div>
          <dt>최고 랭크</dt>
          <dd>{best ? formatBestRank(best) : "–"}</dd>
        </div>
      </dl>

      <button
        type="button"
        className="button button-primary"
        disabled={isLoading || !chart}
        onClick={onStart}
      >
        {isLoading ? "음원 준비 중" : "START PLAY (Enter)"}
      </button>
      <p className="select-error" role="alert">
        {error}
      </p>
    </section>
  );
}
