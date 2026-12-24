import { BACKGROUND_DIM, useSettingsStore } from "../../store/settingsStore";
import { RangeSetting } from "./RangeSetting";

type BackgroundDimSettingProps = {
  hint?: string;
  keepsFocus?: boolean;
};

/** 플레이 배경 이미지의 어둡기 슬라이더. 설정 창과 일시정지 메뉴가 함께 쓴다. */
export function BackgroundDimSetting(props: BackgroundDimSettingProps) {
  const backgroundDim = useSettingsStore((state) => state.backgroundDim);
  const setBackgroundDim = useSettingsStore((state) => state.setBackgroundDim);
  return (
    <RangeSetting
      {...props}
      label="배경 어둡기"
      display={backgroundDim === BACKGROUND_DIM.max ? `${backgroundDim}% (꺼짐)` : `${backgroundDim}%`}
      value={backgroundDim}
      min={BACKGROUND_DIM.min}
      max={BACKGROUND_DIM.max}
      step={BACKGROUND_DIM.step}
      onChange={setBackgroundDim}
    />
  );
}
