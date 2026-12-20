import { useEffect } from "react";
import { controller } from "./game/controller";
import { PlayScreen } from "./screens/PlayScreen";
import { ResultScreen } from "./screens/ResultScreen";
import { SelectScreen } from "./screens/SelectScreen";
import { useGameStore } from "./store/gameStore";

export default function App() {
  const screen = useGameStore((state) => state.screen);

  useEffect(() => () => controller.dispose(), []);

  if (screen === "play") return <PlayScreen />;
  if (screen === "result") return <ResultScreen />;
  return <SelectScreen />;
}
