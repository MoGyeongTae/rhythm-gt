import { useLayoutEffect, useRef } from "react";
import { getNoteCount } from "../../charts/types";
import { calcRank, formatAccuracy } from "../../game/engine/scoring";
import { useGameStore, useSelection } from "../../store/gameStore";
import { recordKey, useRecordStore, type BestRecord } from "../../store/recordStore";
import { revealInside } from "../../utils/scroll";
import { Jacket } from "./Jacket";

/** 옆에 난이도가 더 있다는 것이 보이도록 남기는 폭 */
const TAB_PEEK_PX = 48;

function formatRank({ accuracy, mark }: BestRecord) {
  const rank = calcRank(accuracy, mark);
  return mark ? `${rank} · ${mark}` : rank;
}

export function SongDetail({ onStart }: { onStart: () => void }) {
  const { song, chart } = useSelection();
  const { isLoading, error, selectChart } = useGameStore();
  const records = useRecordStore((state) => state.records);

  const tabsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const selected = tabs?.querySelector('[aria-pressed="true"]');
    if (tabs && selected) revealInside(tabs, selected, TAB_PEEK_PX);
  }, [song, chart]);

  if (!song) return null;
  const best = chart && records[recordKey(song, chart)];

  return (
    <section className="select-detail" aria-label="선택한 곡">
      <Jacket key={song.id} song={song} />

      <div ref={tabsRef} className="tabs" role="group" aria-label="난이도">
        {song.charts.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item === chart}
            disabled={isLoading}
            onClick={() => selectChart(item.id)}
          >
            {item.name} <span>{item.level}</span>
          </button>
        ))}
      </div>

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
          <dd>{best ? formatRank(best) : "–"}</dd>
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
