import { useEffect, useState } from "react";
import type { Jacket } from "../charts/types";

/** 저장한 이미지를 읽어 주소로 바꾼다. 읽는 동안은 null, 읽지 못하면 "failed"다. */
export function useJacketUrl(jacket: Jacket) {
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
