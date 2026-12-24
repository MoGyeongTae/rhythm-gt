import { useEffect, useState } from "react";
import type { Jacket } from "../../charts/types";
import { useJacketUrl } from "../../hooks/useJacketUrl";
import { useSettingsStore } from "../../store/settingsStore";

type BackdropProps = {
  jacket: Jacket;
  /** 이미지가 실제로 보이기 시작하거나 사라질 때 부른다. */
  onVisibleChange: (isVisible: boolean) => void;
};

/**
 * 캔버스 뒤에 까는 재킷 이미지. 읽거나 디코딩하지 못하면 아무것도 그리지 않아 화면의 배경색이 그대로 보인다.
 * 어둡기는 위에 덮는 색만 바꾸므로 이미지를 다시 읽지 않는다.
 */
export function Backdrop({ jacket, onVisibleChange }: BackdropProps) {
  const url = useJacketUrl(jacket);
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");
  const backgroundDim = useSettingsStore((state) => state.backgroundDim);
  const isLoaded = status === "loaded";

  useEffect(() => {
    if (!isLoaded) return;
    onVisibleChange(true);
    return () => onVisibleChange(false);
  }, [isLoaded, onVisibleChange]);

  if (!url || url === "failed" || status === "failed") return null;
  return (
    <div className="backdrop" aria-hidden="true" data-loaded={isLoaded}>
      <img src={url} alt="" draggable={false} onLoad={() => setStatus("loaded")} onError={() => setStatus("failed")} />
      <div className="backdrop-dim" style={{ background: `rgba(8, 9, 20, ${backgroundDim / 100})` }} />
    </div>
  );
}
