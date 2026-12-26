import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import type { Chart, Song } from "../../charts/types";
import { useGameStore } from "../../store/gameStore";
import { formatBestRank, recordKey, useRecordStore } from "../../store/recordStore";
import { revealInside } from "../../utils/scroll";

/** 이보다 많으면 한 줄에 들어가도 탭 대신 셀렉터를 쓴다. */
const MAX_TABS = 3;
/** 드롭다운이 화면 가장자리와 띄우는 거리 */
const VIEWPORT_GAP_PX = 12;
/** 드롭다운의 최대 높이. 이보다 많은 난이도는 안에서 스크롤한다. */
const LIST_MAX_PX = 360;
/** 아래 자리가 이만큼은 있어야 아래로 편다. 모자라면 자리가 더 넓은 쪽으로 편다. */
const LIST_MIN_PX = 260;

type Props = { song: Song; chart: Chart | null };

/**
 * 난이도가 적고 한 줄에 들어가면 탭, 아니면 이전·다음 버튼과 세로 드롭다운을 가진 셀렉터를 보여 준다.
 * 곡이 바뀌면 다시 그리도록 song.id를 key로 준다.
 */
export function DifficultySelect({ song, chart }: Props) {
  const isCandidate = song.charts.length <= MAX_TABS;
  const [measureRef, fits] = useTabsFit();

  return (
    <div className="difficulty">
      {isCandidate && <TabsMeasure ref={measureRef} charts={song.charts} />}
      {isCandidate && fits ? <Tabs song={song} chart={chart} /> : <Picker song={song} chart={chart} />}
    </div>
  );
}

function ChartLabel({ chart }: { chart: Chart }) {
  return (
    <>
      {chart.name} <span>{chart.level}</span>
    </>
  );
}

function Tabs({ song, chart }: Props) {
  const { isLoading, selectChart } = useGameStore();
  return (
    <div className="tabs" role="group" aria-label="난이도">
      {song.charts.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={item === chart}
          disabled={isLoading}
          onClick={() => selectChart(item.id)}
        >
          <ChartLabel chart={item} />
        </button>
      ))}
    </div>
  );
}

/** 탭을 보이지 않게 같은 폭으로 그려 한 줄에 들어가는지 잰다. 보이는 쪽과 상관없으므로 바꿔 그려도 다시 바뀌지 않는다. */
function TabsMeasure({ ref, charts }: { ref: React.Ref<HTMLDivElement>; charts: readonly Chart[] }) {
  return (
    <div ref={ref} className="tabs tabs-measure" aria-hidden="true" inert>
      {charts.map((item) => (
        <button key={item.id} type="button" tabIndex={-1}>
          <ChartLabel chart={item} />
        </button>
      ))}
    </div>
  );
}

/** 처음에는 들어간다고 보고, 그리기 전에 재서 고친다. */
function useTabsFit() {
  const measureRef = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);

  useLayoutEffect(() => {
    const box = measureRef.current;
    if (!box) return;
    const check = () => setFits(box.scrollWidth <= box.clientWidth);
    check();
    // 패널 폭과 글꼴이 바뀌면 다시 잰다. 탭 하나하나도 지켜봐야 글꼴이 늦게 읽혀 글자 폭이 바뀐 것을 안다.
    const observer = new ResizeObserver(check);
    observer.observe(box);
    for (const child of box.children) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  return [measureRef, fits] as const;
}

type Placement = { side: "below" | "above"; maxHeight: number };

function Picker({ song, chart }: Props) {
  const { isLoading, selectChart, moveChart } = useGameStore();
  const records = useRecordStore((state) => state.records);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [placement, setPlacement] = useState<Placement>({ side: "below", maxHeight: LIST_MAX_PX });
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const optionId = (index: number) => `${listId}-${index}`;

  const charts = song.charts;
  const index = chart ? charts.indexOf(chart) : -1;

  const open = () => {
    const bar = barRef.current?.getBoundingClientRect();
    if (bar) {
      // 큰 화면의 가운데 프레임 밖으로 나가지 않게 한다.
      const frame = rootRef.current?.closest(".select")?.getBoundingClientRect();
      const bottom = Math.min(window.innerHeight, frame?.bottom ?? Infinity);
      const top = Math.max(0, frame?.top ?? 0);
      const below = bottom - bar.bottom - VIEWPORT_GAP_PX;
      const above = bar.top - top - VIEWPORT_GAP_PX;
      const side = below >= Math.min(LIST_MIN_PX, above) || below >= above ? "below" : "above";
      setPlacement({ side, maxHeight: Math.max(0, Math.min(LIST_MAX_PX, side === "below" ? below : above)) });
    }
    setActiveIndex(Math.max(0, index));
    setIsOpen(true);
  };

  const close = (returnFocus: boolean) => {
    setIsOpen(false);
    if (returnFocus) barRef.current?.focus();
  };

  const choose = (next: number) => {
    const item = charts[next];
    if (item) selectChart(item.id);
    close(true);
  };

  // 열리면 목록에 포커스를 옮기고 고른 행이 보이게 한다.
  useLayoutEffect(() => {
    if (!isOpen) return;
    listRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  useLayoutEffect(() => {
    const list = listRef.current;
    const option = isOpen && list?.querySelector(`[data-index="${activeIndex}"]`);
    if (list && option) revealInside(list, option);
  }, [isOpen, activeIndex]);

  // 열린 동안은 곡 목록 이동이나 시작 같은 화면 단축키로 키가 새지 않게 먼저 받는다.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.code === "Tab") {
      close(false);
      return;
    }
    event.stopPropagation();
    const last = charts.length - 1;
    const move = (next: number) => {
      event.preventDefault();
      setActiveIndex(Math.min(last, Math.max(0, next)));
    };
    switch (event.code) {
      case "ArrowUp":
        return move(activeIndex - 1);
      case "ArrowDown":
        return move(activeIndex + 1);
      case "Home":
      case "PageUp":
        return move(0);
      case "End":
      case "PageDown":
        return move(last);
      case "Enter":
      case "NumpadEnter":
      case "Space":
        event.preventDefault();
        // 드롭다운을 연 Enter를 계속 누르고 있어도 바로 고르지 않는다.
        if (!event.repeat) choose(activeIndex);
        return;
      case "Escape":
        event.preventDefault();
        if (!event.repeat) close(true);
        return;
      case "ArrowLeft":
      case "ArrowRight":
        // 뒤에서 난이도가 바뀌지 않게 막는다.
        event.preventDefault();
    }
  });

  /** 바깥을 누르거나, 대화상자가 열려 포커스가 바깥으로 옮겨 가면 접는다. */
  const onOutside = useEffectEvent((event: Event) => {
    if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
    close(false);
  });

  useEffect(() => {
    if (!isOpen) return;
    const keyListener = (event: KeyboardEvent) => onKeyDown(event);
    const outsideListener = (event: Event) => onOutside(event);
    window.addEventListener("keydown", keyListener, true);
    window.addEventListener("pointerdown", outsideListener, true);
    window.addEventListener("focusin", outsideListener, true);
    return () => {
      window.removeEventListener("keydown", keyListener, true);
      window.removeEventListener("pointerdown", outsideListener, true);
      window.removeEventListener("focusin", outsideListener, true);
    };
  }, [isOpen]);

  const summary = chart ? `${chart.name} 레벨 ${chart.level}, ${index + 1} / ${charts.length}` : "없음";

  return (
    <div ref={rootRef} className="picker">
      <div className="picker-bar">
        <button
          type="button"
          className="picker-step"
          aria-label="이전 난이도"
          disabled={isLoading || index <= 0}
          onClick={() => moveChart(-1)}
        >
          ‹
        </button>
        <button
          ref={barRef}
          type="button"
          className="picker-current"
          title={chart ? `${chart.name} · ${chart.level}` : undefined}
          aria-label={`난이도 선택: ${summary}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listId : undefined}
          disabled={isLoading}
          // Enter로 곡을 시작하지 않고 드롭다운을 연다. 연 Enter를 계속 누르고 있으면 다시 열지 않는다.
          data-own-enter=""
          onKeyDown={(event) => {
            if (event.repeat) event.preventDefault();
          }}
          onClick={() => (isOpen ? close(true) : open())}
        >
          <span className="picker-name">{chart?.name ?? "–"}</span>
          {chart && <span className="picker-level">· {chart.level}</span>}
          <span className="picker-count">
            {index + 1} / {charts.length}
          </span>
          <span className="picker-caret" aria-hidden="true">
            ▾
          </span>
        </button>
        <button
          type="button"
          className="picker-step"
          aria-label="다음 난이도"
          disabled={isLoading || index >= charts.length - 1}
          onClick={() => moveChart(1)}
        >
          ›
        </button>
      </div>

      {isOpen && (
        <ul
          ref={listRef}
          id={listId}
          className="picker-list"
          data-side={placement.side}
          style={{ maxHeight: placement.maxHeight }}
          role="listbox"
          aria-label="난이도"
          aria-activedescendant={optionId(activeIndex)}
          tabIndex={-1}
        >
          {charts.map((item, itemIndex) => {
            const best = records[recordKey(song, item)];
            return (
              <li
                key={item.id}
                id={optionId(itemIndex)}
                data-index={itemIndex}
                className="picker-option"
                role="option"
                aria-selected={item === chart}
                data-active={itemIndex === activeIndex || undefined}
                title={`${item.name} · ${item.level}`}
                aria-label={`${item.name} 레벨 ${item.level}, ${best ? `최고 ${formatBestRank(best)}` : "기록 없음"}`}
                onPointerMove={() => setActiveIndex(itemIndex)}
                onClick={() => choose(itemIndex)}
              >
                <span className="picker-option-name">
                  {item.name} <span>· {item.level}</span>
                </span>
                <span className="picker-option-best">
                  {best ? formatBestRank(best) : "—"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
