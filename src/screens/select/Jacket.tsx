import type { Jacket as JacketData, Song } from "../../charts/types";

type Preset = Extract<JacketData, { type: "preset" }>["preset"];

const ART: Record<Preset, React.ReactNode> = {
  rings: (
    <>
      {[34, 62, 90, 118, 146].map((radius) => (
        <circle key={radius} className="jacket-line" cx="200" cy="200" r={radius} />
      ))}
      <path className="jacket-accent" d="M200 54a146 146 0 0 1 146 146h-28a118 118 0 0 0-118-118z" />
      <circle className="jacket-ink" cx="200" cy="200" r="10" />
    </>
  ),
  horizon: (
    <>
      <circle className="jacket-accent" cx="268" cy="150" r="62" />
      {[212, 222, 236, 254, 276, 302, 332].map((y) => (
        <path key={y} className="jacket-line jacket-line-strong" d={`M40 ${y}H360`} />
      ))}
      <path className="jacket-ink" d="M40 206h320v4H40z" />
    </>
  ),
  stairs: (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((step) => (
        <path
          key={step}
          className={step === 5 ? "jacket-accent" : "jacket-ink"}
          d={`M${40 + step * 40} ${330 - step * 36}h40v8h-40z`}
        />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((step) => (
        <path key={step} className="jacket-line" d={`M${60 + step * 40} ${338 - step * 36}V360`} />
      ))}
    </>
  ),
};

/** 이미지 재킷은 아직 그리지 않고 빈 칸으로 둔다. */
export function Jacket({ song }: { song: Song }) {
  return (
    <svg className="jacket" viewBox="0 0 400 400" role="img" aria-label={`${song.title} 재킷`}>
      {song.jacket.type === "preset" && ART[song.jacket.preset]}
    </svg>
  );
}
