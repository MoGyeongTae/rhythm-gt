import { useEffect, useId, useRef, useState } from "react";
import { BackgroundDimSetting } from "../../components/ui/BackgroundDimSetting";
import { RangeSetting } from "../../components/ui/RangeSetting";
import { SegmentSetting } from "../../components/ui/SegmentSetting";
import { ToggleSetting } from "../../components/ui/ToggleSetting";
import { VolumeSetting } from "../../components/ui/VolumeSetting";
import { formatLaneKeys } from "../../game/engine/laneKeys";
import { useModalDialog } from "../../hooks/useModalDialog";
import { JUDGE_LINE, OFFSET, SPEED, useSettingsStore } from "../../store/settingsStore";
import { formatOffset, formatSpeed } from "../../utils/format";
import { CalibrationDialog } from "./CalibrationDialog";
import { KeyBindingDialog } from "./KeyBindingDialog";
import { NotePreview } from "./NotePreview";

const NOTE_THICKNESS_OPTIONS = [
  { value: "normal", label: "보통" },
  { value: "thick", label: "두껍게" },
] as const;

const LANE_POSITION_OPTIONS = [
  { value: "left", label: "왼쪽" },
  { value: "center", label: "가운데" },
  { value: "right", label: "오른쪽" },
] as const;

type SubDialog = "keys" | "calibration";

type SettingsDialogProps = {
  onClose: () => void;
  onCalibratingChange: (isCalibrating: boolean) => void;
};

/**
 * 설정 창. 키 설정과 싱크 보정은 겹쳐 띄우지 않고 설정 창과 자리를 바꾼다.
 * 열린 창이 언제나 하나이므로 Esc도 한 번에 한 단계만 닫는다.
 */
export function SettingsDialog({ onClose, onCalibratingChange }: SettingsDialogProps) {
  const [subDialog, setSubDialog] = useState<SubDialog | null>(null);
  /** 마지막으로 연 하위 창. 돌아왔을 때 그 창을 연 버튼에 포커스를 돌려준다. */
  const [lastSubDialog, setLastSubDialog] = useState<SubDialog | null>(null);

  const open = (next: SubDialog) => {
    setSubDialog(next);
    setLastSubDialog(next);
    onCalibratingChange(next === "calibration");
  };
  const back = () => {
    setSubDialog(null);
    onCalibratingChange(false);
  };

  if (subDialog === "keys") return <KeyBindingDialog onClose={back} />;
  if (subDialog === "calibration") return <CalibrationDialog onClose={back} />;
  return <SettingsForm returnedFrom={lastSubDialog} onOpen={open} onClose={onClose} />;
}

type SettingsFormProps = {
  returnedFrom: SubDialog | null;
  onOpen: (subDialog: SubDialog) => void;
  onClose: () => void;
};

function SettingsForm({ returnedFrom, onOpen, onClose }: SettingsFormProps) {
  const {
    speed,
    offsetMs,
    judgeLinePercent,
    lanePosition,
    noteThickness,
    hitSound,
    showFastSlow,
    previewAudio,
    laneKeys,
    setSpeed,
    setOffset,
    setJudgeLinePercent,
    setLanePosition,
    setNoteThickness,
    setHitSound,
    setShowFastSlow,
    setPreviewAudio,
  } = useSettingsStore();
  const { dialogRef, close } = useModalDialog({ closeOnBackdrop: true });
  const keysRef = useRef<HTMLButtonElement>(null);
  const calibrationRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  // 처음 열 때는 슬라이더 대신 창에 포커스를 두어, 누르던 방향키가 값을 바꾸지 않게 한다.
  useEffect(() => {
    const target = { keys: keysRef, calibration: calibrationRef };
    (returnedFrom ? target[returnedFrom] : dialogRef).current?.focus();
  }, [returnedFrom, dialogRef]);

  return (
    <dialog
      ref={dialogRef}
      className="dialog settings-dialog"
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      onCancel={(event) => event.preventDefault()}
      onClose={onClose}
    >
      <h2 id={`${id}-title`}>설정</h2>

      <div className="settings-body">
        <section aria-labelledby={`${id}-play`}>
          <h3 id={`${id}-play`}>플레이</h3>
          <RangeSetting
            label="배속"
            hint="노트가 내려오는 속도"
            display={formatSpeed(speed)}
            value={speed}
            min={SPEED.min}
            max={SPEED.max}
            step={SPEED.step}
            onChange={setSpeed}
          />
          <RangeSetting
            label="오프셋"
            hint="입력이 늦게 잡히면 +, 빠르게 잡히면 −"
            display={formatOffset(offsetMs)}
            value={offsetMs}
            min={OFFSET.min}
            max={OFFSET.max}
            step={OFFSET.step}
            onChange={setOffset}
          />
          <RangeSetting
            label="판정선 위치"
            hint="낮을수록 레인이 짧아지고 판정선이 올라갑니다"
            display={`${judgeLinePercent}%`}
            value={judgeLinePercent}
            min={JUDGE_LINE.min}
            max={JUDGE_LINE.max}
            step={JUDGE_LINE.step}
            onChange={setJudgeLinePercent}
          />
          <SegmentSetting
            label="레인 위치"
            hint="플레이 화면에서 레인의 가로 위치"
            value={lanePosition}
            options={LANE_POSITION_OPTIONS}
            onChange={setLanePosition}
          />
          <div className="settings-actions">
            <button
              ref={keysRef}
              type="button"
              className="dialog-button"
              aria-haspopup="dialog"
              onClick={() => onOpen("keys")}
            >
              키 설정 <span>[{formatLaneKeys(laneKeys)}]</span>
            </button>
            <button
              ref={calibrationRef}
              type="button"
              className="dialog-button"
              aria-haspopup="dialog"
              onClick={() => onOpen("calibration")}
            >
              싱크 보정
            </button>
          </div>
        </section>

        <section aria-labelledby={`${id}-audio`}>
          <h3 id={`${id}-audio`}>오디오 · 표시</h3>
          <VolumeSetting hint="모든 소리의 크기" keepsFocus />
          <BackgroundDimSetting hint="플레이 배경 재킷 어둡기 (100%는 끔)" />
          <ToggleSetting
            label="타격음"
            hint="키를 누를 때 나는 짧은 소리"
            checked={hitSound}
            onChange={setHitSound}
          />
          <ToggleSetting
            label="FAST / SLOW 표시"
            hint="입력이 빨랐는지 늦었는지 표시"
            checked={showFastSlow}
            onChange={setShowFastSlow}
          />
          <ToggleSetting
            label="미리듣기"
            hint="고른 곡의 하이라이트 재생"
            checked={previewAudio}
            onChange={setPreviewAudio}
          />
          <div className="note-setting">
            <SegmentSetting
              label="노트 두께"
              hint="사각형 노트의 세로 두께"
              value={noteThickness}
              options={NOTE_THICKNESS_OPTIONS}
              onChange={setNoteThickness}
            />
            <NotePreview thickness={noteThickness} />
          </div>
        </section>
      </div>

      <footer>
        <button type="button" className="button button-primary" onClick={close}>
          닫기
        </button>
      </footer>
    </dialog>
  );
}
