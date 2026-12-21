import type { TimingCounts } from "../../game/engine/scoring";

const ORDER = ["fast", "just", "slow"] as const;

/** 막대는 장식이고 값은 글자로 읽는다. 판정이 없으면 빈 막대만 남는다. */
export function TimingDistribution({ timings }: { timings: TimingCounts }) {
  return (
    <div className="timings">
      <dl>
        {ORDER.map((kind) => (
          <div key={kind} data-timing={kind}>
            <dt>{kind.toUpperCase()}</dt>
            <dd>{timings[kind]}</dd>
          </div>
        ))}
      </dl>
      <div className="timing-bar" aria-hidden="true">
        {ORDER.map((kind) => (
          <span key={kind} data-timing={kind} style={{ flexGrow: timings[kind] }} />
        ))}
      </div>
    </div>
  );
}
