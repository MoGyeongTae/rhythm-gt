import { SONGS } from "../../charts/catalog";
import { JudgmentList } from "../../components/ui/JudgmentList";
import { controller } from "../../game/controller";
import { formatAccuracy } from "../../game/engine/scoring";
import { useKeyDown } from "../../hooks/useKeyDown";
import { useGameStore } from "../../store/gameStore";
import { formatScore } from "../../utils/format";
import { TimingDistribution } from "./TimingDistribution";

const exit = () => controller.exit();
const restart = () => controller.restart();
const KEYS = { Escape: exit, KeyR: restart };

export function ResultScreen() {
  const { songIndex, difficulty, result } = useGameStore();
  const song = SONGS[songIndex];

  useKeyDown(KEYS);

  if (!result) return null;

  return (
    <main className="result">
      <header>
        <h1>{song.title}</h1>
        <p>
          {difficulty} {song.difficulties[difficulty].level}
        </p>
      </header>

      <div className="result-body">
        <section className="result-rank" aria-label="랭크">
          <p className="result-status">
            <span>{result.cleared ? "CLEAR" : "FAILED"}</span>
            {result.mark === "AP" && <strong className="badge badge-strong">ALL PERFECT</strong>}
            {result.mark === "FC" && <strong className="badge">FULL COMBO</strong>}
          </p>
          <p className="rank" data-rank={result.rank}>
            {result.rank}
          </p>
        </section>

        <section className="result-stats" aria-label="기록">
          <p className="label">
            Score
            {result.isNewRecord && <em className="badge">최고 기록</em>}
          </p>
          <p className="score">{formatScore(result.score)}</p>
          <dl className="facts">
            <div>
              <dt>Accuracy</dt>
              <dd>{formatAccuracy(result.accuracy)}%</dd>
            </div>
            <div>
              <dt>Max Combo</dt>
              <dd>
                {result.maxCombo}
                <small> / {result.maxPossibleCombo}</small>
              </dd>
            </div>
          </dl>
          <JudgmentList counts={result.counts} />
          <TimingDistribution timings={result.timings} />
        </section>
      </div>

      <footer>
        <button type="button" className="button" onClick={exit}>
          ← 곡 선택으로 (ESC)
        </button>
        <button type="button" className="button button-primary" onClick={restart}>
          다시 플레이 (R)
        </button>
      </footer>
    </main>
  );
}
