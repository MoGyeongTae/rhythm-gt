import { useState } from "react";
import type { Jacket as JacketData, Song } from "../../charts/types";
import { useJacketUrl } from "../../hooks/useJacketUrl";

type Preset = Extract<JacketData, { type: "preset" }>["preset"];

/** 640×360. 칸을 가득 채우도록 가장자리가 잘리므로 중요한 모양은 가운데에 둔다. */
const ART: Record<Preset, React.ReactNode> = {
  rings: (
    <>
      <circle className="jacket-disc" cx="400" cy="180" r="236" />
      {[236, 214, 192, 170, 148, 126, 104, 82].map((radius) => (
        <circle key={radius} className="jacket-line" cx="400" cy="180" r={radius} />
      ))}
      <path className="jacket-accent" d="M400 32a148 148 0 0 1 148 148h-22a126 126 0 0 0-126-126z" />
      <circle className="jacket-label" cx="400" cy="180" r="56" />
      <circle className="jacket-accent" cx="400" cy="180" r="6" />
    </>
  ),
  horizon: (
    <>
      <circle className="jacket-accent" cx="410" cy="142" r="64" />
      <path className="jacket-disc" d="M0 178h640v182H0z" />
      <path className="jacket-ink" d="M0 176h640v3H0z" />
      {[188, 200, 215, 233, 254, 278, 305, 335].map((y) => (
        <path key={y} className="jacket-line" d={`M0 ${y}H640`} />
      ))}
      <path className="jacket-label" d="M346 215h128v3H346zM362 233h96v3H362zM382 254h56v3H382z" />
    </>
  ),
  stairs: (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((step) => (
        <path key={step} className="jacket-line" d={`M${step * 64} ${312 - step * 28}V360`} />
      ))}
      <path className="jacket-disc" d="M384 144h64v216h-64z" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((step) => (
        <path
          key={step}
          className={step === 6 ? "jacket-accent" : "jacket-ink"}
          d={`M${step * 64} ${312 - step * 28}h64v6h-64z`}
        />
      ))}
    </>
  ),
};

/** 이미지를 불러오지 못했을 때 대신 그린다. */
const FALLBACK: Preset = "rings";

/** 곡이 바뀌면 이전 재킷이 남지 않도록 곡마다 key를 다르게 준다. */
export function Jacket({ song: { title, jacket } }: { song: Song }) {
  /** 불러오지 못한 주소. 주소로 비교하므로 다음 곡의 이미지에는 이어지지 않는다. */
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = useJacketUrl(jacket);
  const label = `${title} 재킷`;

  if (jacket.type === "blob" && url === null) return <div className="jacket" role="img" aria-label={label} />;
  if (jacket.type !== "preset" && url && url !== "failed" && url !== failedUrl) {
    // key가 없으면 다음 이미지를 받는 동안 이전 곡의 재킷이 남는다.
    return (
      <img
        key={url}
        className="jacket"
        src={url}
        alt={label}
        onError={() => setFailedUrl(url)}
      />
    );
  }
  return (
    <svg
      className="jacket jacket-art"
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
    >
      {ART[jacket.type === "preset" ? jacket.preset : FALLBACK]}
    </svg>
  );
}
