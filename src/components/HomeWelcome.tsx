import workbenchImage from "../assets/home/pro-workbench.png";
import { ArrowDownToLine, ArrowRight, Code2, Layers3, Play } from "lucide-react";

import { DevViewIcon } from "./DevViewIcon";

const environments = [
  { name: "Simple Dev", description: "Edit web files and see changes in a live preview.", view: "simple", style: "simple" },
  { name: "Pro Dev", description: "Work across files with search, diagnostics and a terminal.", view: "advanced", style: "pro" },
  { name: "Vibe Code", description: "Discuss your project with an optional AI connection and review proposed changes.", view: "vibe", style: "vibe" },
  ...(import.meta.env.VITE_VISUAL_DEV_ENABLED !== "false" ? [{ name: "Visual Dev", description: "Inspect and edit visual elements alongside their source on larger screens.", view: "visual", style: "visual" } as const] : []),
] as const;

export function HomeWelcome({ greeting, onCreate, onImport, onExample }: {
  greeting: string;
  onCreate: () => void; onImport: () => void; onExample: () => void;
}) {
  return <div className="home-launch-intro">
    <section className="home-welcome-intro" aria-labelledby="home-welcome-title">
      <div className="home-welcome-copy">
        <h1 className="home-personal-greeting">{greeting}</h1>
        <div className="home-welcome-eyebrow"><Layers3 size={16} aria-hidden="true" /> Development workspace</div>
        <h2 id="home-welcome-title">One workspace.<br />{" "}Multiple ways to build.</h2>
        <p>Build, preview and refine projects in your browser. Start without an account, and connect AI when you need it.</p>
        <div className="home-welcome-actions">
          <button className="home-welcome-primary" onClick={onCreate}><Code2 size={17} aria-hidden="true" /> Create project</button>
          <button onClick={onImport}><ArrowDownToLine size={17} aria-hidden="true" /> Import project</button>
          <button onClick={onExample}><Play size={16} aria-hidden="true" /> Try an example</button>
        </div>
      </div>
      <figure className="home-workbench-evidence">
        <img src={workbenchImage} alt="Pro Dev showing the project explorer, source editor and live counter preview" width={960} height={600} />
        <figcaption>Pro Dev workbench</figcaption>
      </figure>
    </section>
    <section className="home-environments" aria-labelledby="home-environments-title">
      <h2 id="home-environments-title">Development views</h2>
      <div className="home-environment-grid">{environments.map(({ name, description, view, style }) =>
        <article className={"home-environment " + style} key={name}>
          <span className="home-environment-icon"><DevViewIcon view={view} size={20} /></span>
          <h3>{name}</h3><p>{description}</p>
        </article>)}</div>
    </section>
    <p className="home-privacy-note">Projects are stored in this browser. Export a backup to keep a copy.</p>
  </div>;
}

export function HomeDashboardHeader({ greeting, onCreate, onImport }: { greeting: string; onCreate: () => void; onImport: () => void }) {
  return <div className="home-dashboard-header">
    <div><h1>{greeting}</h1><p>Continue working on your projects.</p></div>
    <div className="home-welcome-actions">
      <button onClick={onImport}><ArrowDownToLine size={16} aria-hidden="true" /> Import</button>
      <button className="home-welcome-primary" onClick={onCreate}>Create project <ArrowRight size={16} aria-hidden="true" /></button>
    </div>
  </div>;
}
