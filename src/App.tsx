import { useEffect } from "react";
import { controller } from "./game/controller";
import { PlayScreen } from "./screens/play/PlayScreen";
import { ResultScreen } from "./screens/result/ResultScreen";
import { SelectScreen } from "./screens/select/SelectScreen";
import { useGameStore } from "./store/gameStore";

export default function App() {
  const screen = useGameStore((state) => state.screen);

  useEffect(() => () => controller.dispose(), []);

  if (screen === "play") return <PlayScreen />;
  if (screen === "result") return <ResultScreen />;
  return <SelectScreen />;
}
