/**
 * 상자 안에서만 스크롤해 항목을 보이게 한다. scrollIntoView는 바깥 페이지까지 함께 움직인다.
 * margin은 옆에 항목이 더 있다는 것이 보이도록 남기는 여백이다.
 */
export function revealInside(box: HTMLElement, item: Element, margin = 0) {
  const outer = box.getBoundingClientRect();
  const inner = item.getBoundingClientRect();
  const top = outer.top + box.clientTop;
  const left = outer.left + box.clientLeft;
  box.scrollTop += overflow(inner.top, inner.bottom, top, top + box.clientHeight, 0);
  box.scrollLeft += overflow(inner.left, inner.right, left, left + box.clientWidth, margin);
}

/** 자리가 모자라면 여백을 줄이고, 항목이 상자보다 크면 시작 쪽을 맞춘다. */
function overflow(start: number, end: number, min: number, max: number, margin: number) {
  const space = Math.max(0, max - min - (end - start));
  const inset = Math.min(margin, space / 2);
  return Math.min(start - inset - min, Math.max(0, end + inset - max));
}
