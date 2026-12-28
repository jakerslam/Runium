import { ArrowDownToLine, ArrowRight, Code2, Layers3, Play, Sparkles, SquareCode } from "lucide-react";

const environments = [
  { name: "Simple Dev", description: "Edit web files and see changes in a live preview.", icon: Code2, style: "simple" },
  { name: "Pro Dev", description: "Work across files with search, diagnostics and a terminal.", icon: SquareCode, style: "pro" },
  { name: "Vibe Code", description: "Discuss your project with an optional AI connection and review proposed changes.", icon: Sparkles, style: "vibe" },
] as const;

export function HomeWelcome({ onCreate, onImport, onExample }: {
  onCreate: () => void; onImport: () => void; onExample: () => void;
}) {
  return <div className="home-launch-intro">
    <section className="home-welcome-intro" aria-labelledby="home-welcome-title">
      <div className="home-welcome-copy">
        <div className="home-welcome-eyebrow"><Layers3 size={16} aria-hidden="true" /> Development workspace</div>
        <h1 id="home-welcome-title">One workspace.<br />Multiple ways to build.</h1>
        <p>Build, preview and refine projects in your browser. Start without an account, and connect AI when you need it.</p>
        <div className="home-welcome-actions">
          <button className="home-welcome-primary" onClick={onCreate}><Code2 size={17} aria-hidden="true" /> Create project</button>
          <button onClick={onImport}><ArrowDownToLine size={17} aria-hidden="true" /> Import project</button>
          <button onClick={onExample}><Play size={16} aria-hidden="true" /> Try an example</button>
        </div>
      </div>
    </section>
    <section className="home-environments" aria-labelledby="home-environments-title">
      <h2 id="home-environments-title">Three ways to develop</h2>
      <div className="home-environment-grid">{environments.map(({ name, description, icon: Icon, style }) =>
        <article className={"home-environment " + style} key={name}>
          <span className="home-environment-icon"><Icon size={20} aria-hidden="true" /></span>
          <h3>{name}</h3><p>{description}</p>
        </article>)}</div>
    </section>
    <p className="home-privacy-note">Projects are stored in this browser. Export a backup to keep a copy.</p>
  </div>;
}

export function HomeDashboardHeader({ onCreate, onImport }: { onCreate: () => void; onImport: () => void }) {
  return <div className="home-dashboard-header">
    <div><span className="home-welcome-eyebrow"><Layers3 size={15} aria-hidden="true" /> Runium workspace</span><h1>Overview</h1></div>
    <div className="home-welcome-actions">
      <button onClick={onImport}><ArrowDownToLine size={16} aria-hidden="true" /> Import</button>
      <button className="home-welcome-primary" onClick={onCreate}>Create project <ArrowRight size={16} aria-hidden="true" /></button>
    </div>
  </div>;
}
