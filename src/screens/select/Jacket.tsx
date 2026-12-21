import { useEffect, useState } from "react";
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

/** 이미지를 불러오지 못했을 때 대신 그린다. */
const FALLBACK: Preset = "rings";

/** 저장한 이미지를 읽어 주소로 바꾼다. 읽는 동안은 null, 읽지 못하면 "failed"다. */
function useJacketUrl(jacket: JacketData) {
  const load = jacket.type === "blob" ? jacket.load : null;
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!load) return;
    let isStale = false;
    let created: string | null = null;
    load().then(
      (blob) => {
        if (isStale) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      },
      () => {
        if (!isStale) setUrl("failed");
      },
    );
    return () => {
      isStale = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [load]);

  return jacket.type === "image" ? jacket.url : url;
}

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
    <svg className="jacket" viewBox="0 0 400 400" role="img" aria-label={label}>
      {ART[jacket.type === "preset" ? jacket.preset : FALLBACK]}
    </svg>
  );
}
