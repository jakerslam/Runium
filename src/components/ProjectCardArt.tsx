import { useEffect, useRef, useState } from "react";
import { BookOpen, Code2, Package, Server, Terminal, Cpu } from "lucide-react";
import { loadProjectThumbnail, isThumbnailImage } from "./Utilities/codePlaygroundStorage";
import type { SandboxProject } from "./Utilities/codePlaygroundHelpers";

export function thumbnailKind(project: SandboxProject, technology: string) {
  const paths = project.files.map(file => file.name.toLowerCase());
  if (technology === "Python") return "python";
  if (paths.some(path => /(^|\/)(readme|docs?)(\.|\/|$)|\.md$/.test(path)) && !paths.some(path => /\.html?$|\.[jt]sx?$/.test(path))) return "docs";
  if (paths.some(path => /(^|\/)(server|api|app)\.[cm]?[jt]s$/.test(path)) && !paths.some(path => /\.html?$|\.[jt]sx$/.test(path))) return "server";
  if (paths.some(path => /(^|\/)(cli|bin)(\.|\/|$)/.test(path))) return "cli";
  if (paths.includes("package.json") && !paths.some(path => /\.html?$|\.[jt]sx$/.test(path))) return "package";
  return "project";
}

/** Lazy local lookup. Cards never start or embed a project runtime. */
export function ProjectCardArt({ project, technology, designated }: {
  project: SandboxProject; technology: string; designated?: string;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const [cached, setCached] = useState<string>();
  const [failed, setFailed] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    const load = () => { void loadProjectThumbnail(project.id).then(record => {
      if (!cancelled) setCached(isThumbnailImage(record?.image) ? record.image : undefined);
    }).catch(() => { /* The designated image or fallback remains available. */ }); };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); load(); }
    }, { rootMargin: "160px" });
    if (observer && element.current) observer.observe(element.current); else load();
    return () => { cancelled = true; observer?.disconnect(); };
  }, [project.id]);
  const image = [cached, designated].find(value => isThumbnailImage(value) && value !== failed);
  const kind = thumbnailKind(project, technology);
  const Icon = kind === "python" ? Cpu : kind === "docs" ? BookOpen : kind === "server" ? Server : kind === "cli" ? Terminal : kind === "package" ? Package : Code2;
  return <span ref={element} className={`home-card-art thumb-${kind}`}>
    {image ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(image)} /> : <Icon size={34} strokeWidth={1.6} aria-hidden="true" />}
  </span>;
}
