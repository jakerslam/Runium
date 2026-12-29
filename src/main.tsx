import { createRoot } from "react-dom/client";
import App from "./App";
import { applyThemePreferences, loadThemePreferences } from "./runtime/themePreferences";
applyThemePreferences(loadThemePreferences());
const root = createRoot(document.getElementById("root")!);
if (import.meta.env.DEV && location.pathname.replace(/\/$/, "").endsWith("/__visual-dev/workspace")) {
  void import("./dev/VisualDevWorkspace").then(({ default: Workspace }) => root.render(<Workspace />));
} else if (import.meta.env.DEV && location.pathname.replace(/\/$/, "").endsWith("/__visual-dev")) {
  void import("./dev/VisualDevHarness").then(({ default: Harness }) => root.render(<Harness />));
} else {
  root.render(<App />);
}
