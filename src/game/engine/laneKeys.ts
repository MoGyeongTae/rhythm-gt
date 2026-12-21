/** 레인 0~3에 쓰는 event.code. 순서가 곧 레인 번호다. */
export type LaneKeys = readonly string[];

export const DEFAULT_LANE_KEYS: LaneKeys = ["KeyD", "KeyF", "KeyJ", "KeyK"];

export const LANE_KEY_PRESETS: readonly LaneKeys[] = [
  DEFAULT_LANE_KEYS,
  ["KeyA", "KeyS", "Semicolon", "Quote"],
  ["KeyZ", "KeyX", "Period", "Slash"],
];

/**
 * 레인에 지정할 수 있는 키와 표시 글자. 여기에 없는 키는 모두 막는다.
 * 화면 단축키, 조합 키, 기능 키, 한/영과 한자, 빈 code가 막히는 쪽에 들어간다.
 */
const KEY_LABELS: ReadonlyMap<string, string> = new Map([
  ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (letter) => [`Key${letter}`, letter] as const),
  ...Array.from("0123456789", (digit) => [`Digit${digit}`, digit] as const),
  ...Array.from("0123456789", (digit) => [`Numpad${digit}`, `Num${digit}`] as const),
  ["Semicolon", ";"],
  ["Quote", "'"],
  ["Comma", ","],
  ["Period", "."],
  ["Slash", "/"],
  ["BracketLeft", "["],
  ["BracketRight", "]"],
  ["Minus", "-"],
  ["Equal", "="],
  ["Backslash", "\\"],
  ["Backquote", "`"],
  ["IntlBackslash", "<"],
  ["NumpadAdd", "Num+"],
  ["NumpadSubtract", "Num-"],
  ["NumpadMultiply", "Num*"],
  ["NumpadDivide", "Num/"],
  ["NumpadDecimal", "Num."],
]);

export function isLaneKeyAllowed(code: string) {
  return KEY_LABELS.has(code);
}

export function formatKeyCode(code: string) {
  return KEY_LABELS.get(code) ?? code;
}

export function formatLaneKeys(keys: LaneKeys) {
  return keys.map(formatKeyCode).join(" ");
}

/** 저장값의 길이, 타입, 중복, 허용 여부 중 하나라도 어긋나면 기본값을 쓴다. */
export function parseLaneKeys(value: unknown): LaneKeys {
  const isValid =
    Array.isArray(value) &&
    value.length === DEFAULT_LANE_KEYS.length &&
    value.every((code) => typeof code === "string" && isLaneKeyAllowed(code)) &&
    new Set(value).size === value.length;
  return isValid ? value : DEFAULT_LANE_KEYS;
}

/** 다른 레인이 쓰던 키를 지정하면 두 레인의 키를 맞바꾼다. */
export function assignLaneKey(keys: LaneKeys, lane: number, code: string): LaneKeys {
  return keys.map((current, index) => {
    if (index === lane) return code;
    return current === code ? keys[lane] : current;
  });
}
