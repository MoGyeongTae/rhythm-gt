import { useImportStore } from "../../store/importStore";

/**
 * 곡 등록의 진행과 결과. 목록 아래에 붙어 줄들이 위아래로 움직이지 않는다.
 * 바뀐 글을 스크린 리더가 읽도록 알릴 것이 없을 때도 자리는 남긴다.
 */
export function ImportStatus() {
  const { progress, message, dismiss } = useImportStore();
  return (
    <div className="import-status" data-empty={progress === null && message === null}>
      <p role="status">
        {progress !== null && `곡을 등록하고 있습니다 · ${progress}`}
        {message && !message.isError && message.text}
      </p>
      <p role="alert">{message?.isError && message.text}</p>
      {message && (
        <button type="button" data-own-enter onClick={dismiss}>
          닫기
        </button>
      )}
    </div>
  );
}
