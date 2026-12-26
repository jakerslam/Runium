import { createRoot } from "react-dom/client";
import App from "./App";
import { applyThemePreferences, loadThemePreferences } from "./runtime/themePreferences";
applyThemePreferences(loadThemePreferences());
createRoot(document.getElementById("root")!).render(<App />);
