import { createRoot } from "react-dom/client";
import App from "./App";
import { installMobileViewportSizing } from "./runtime/mobileViewport";
installMobileViewportSizing();
import { applyThemePreferences, loadThemePreferences } from "./runtime/themePreferences";
applyThemePreferences(loadThemePreferences());
const root = createRoot(document.getElementById("root")!);
if (import.meta.env.DEV && location.pathname.replace(/\/$/, "").endsWith("/__visual-dev")) {
  void import("./dev/VisualDevHarness").then(({ default: Harness }) => root.render(<Harness />));
} else {
  root.render(<App />);
}
