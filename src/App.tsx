import { useEffect } from "react";
import { controller } from "./game/controller";
import { PlayScreen } from "./screens/play/loadPlayScreen";
import { ResultScreen } from "./screens/result/ResultScreen";
import { SelectScreen } from "./screens/select/SelectScreen";
import { useGameStore } from "./store/gameStore";

export default function App() {
  const screen = useGameStore((state) => state.screen);
  const round = useGameStore((state) => state.round);

  useEffect(() => () => controller.dispose(), []);

  if (screen === "play" && round && PlayScreen) return <PlayScreen round={round} />;
  if (screen === "result" && round) return <ResultScreen round={round} />;
  return <SelectScreen />;
}
