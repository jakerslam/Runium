import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import html from "./fixtures/visual-dashboard.html?raw";
import css from "./fixtures/visual-dashboard.css?raw";

export function makeVisualDashboardStudy() {
  const project = makeProject("Visual Dev dashboard study", "website");
  return {
    ...project,
    files: project.files.map(file => file.name === "index.html" ? { ...file, content: html }
      : file.name === "style.css" ? { ...file, content: css } : file)
  };
}
