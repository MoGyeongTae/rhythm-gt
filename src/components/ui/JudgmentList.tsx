import type { JudgmentCounts } from "../../game/engine/scoring";

const ORDER = ["perfect", "good", "bad", "miss"] as const;

export function JudgmentList({ counts }: { counts: JudgmentCounts }) {
  return (
    <dl className="judgments">
      {ORDER.map((kind) => (
        <div key={kind}>
          <dt>{kind.toUpperCase()}</dt>
          <dd>{counts[kind]}</dd>
        </div>
      ))}
    </dl>
  );
}
