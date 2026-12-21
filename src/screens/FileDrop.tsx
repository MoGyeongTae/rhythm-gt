import { useEffect, useState } from "react";
import { importFiles } from "../library/library";
import { useGameStore } from "../store/gameStore";
import { useImportStore } from "../store/importStore";

function hasFiles(event: DragEvent) {
  return event.dataTransfer?.types.includes("Files") ?? false;
}

/** 곡 선택 화면에서 다른 일을 하지 않을 때만 받는다. */
function canImport() {
  const { screen, isLoading } = useGameStore.getState();
  return (
    screen === "select" &&
    !isLoading &&
    useImportStore.getState().progress === null &&
    document.querySelector("dialog[open]") === null
  );
}

/**
 * 창 어디에나 .osz를 놓을 수 있게 한다.
 * 받지 않을 때도 기본 동작은 막는다. 막지 않으면 브라우저가 놓은 파일을 열면서 게임을 떠난다.
 */
export function FileDrop() {
  const [isOver, setIsOver] = useState(false);

  useEffect(() => {
    /** 마지막으로 들어간 요소. 자식으로 옮길 때는 들어간 뒤에 나가므로 이 요소에서 나갈 때만 창을 벗어난 것이다. */
    let target: EventTarget | null = null;

    const onDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      target = event.target;
      setIsOver(canImport());
    };
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      const isAccepted = canImport();
      event.dataTransfer!.dropEffect = isAccepted ? "copy" : "none";
      // 끄는 동안 로딩이 끝나거나 화면이 바뀌면 따라간다.
      setIsOver(isAccepted);
    };
    const onDragLeave = (event: DragEvent) => {
      if (event.target === target) setIsOver(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setIsOver(false);
      if (canImport()) void importFiles(Array.from(event.dataTransfer!.files));
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  if (!isOver) return null;
  return (
    <div className="file-drop" aria-hidden="true">
      <strong>놓으면 곡을 추가합니다</strong>
      <span>osu!mania 4K 채보가 든 .osz 파일</span>
    </div>
  );
}
