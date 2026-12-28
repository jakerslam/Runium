import { useEffect, useRef, useState } from "react";
import { Atom, BookOpen, Braces, Code2, Globe, Package, Server, Terminal, Cpu } from "lucide-react";
import { loadProjectThumbnail, isThumbnailImage } from "./Utilities/codePlaygroundStorage";
import { ProjectCardPreview } from "./ProjectCardPreview";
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

/** Respect saved thumbnails and render a live preview when no image is saved. */
export function ProjectCardArt({ project, technology, designated }: {
  project: SandboxProject; technology: string; designated?: string;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const [cached, setCached] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [failed, setFailed] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    const load = () => { void loadProjectThumbnail(project.id).then(record => {
      if (!cancelled) { setCached(isThumbnailImage(record?.image) ? record.image : undefined); setAutomatic(record?.automatic !== false); setLoaded(true); }
    }).catch(() => { if (!cancelled) setLoaded(true); }); };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); load(); }
    }, { rootMargin: "160px" });
    if (observer && element.current) observer.observe(element.current); else load();
    return () => { cancelled = true; observer?.disconnect(); };
  }, [project.id]);
  const image = [designated, cached].find(value => isThumbnailImage(value) && value !== failed);
  const kind = thumbnailKind(project, technology);
  const Icon = technology.includes("React") ? Atom : technology.includes("TypeScript") ? Braces : technology.includes("HTML") ? Globe : kind === "python" ? Cpu : kind === "docs" ? BookOpen : kind === "server" ? Server : kind === "cli" ? Terminal : kind === "package" ? Package : Code2;
  const fallback = image ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(image)} /> : <Icon size={34} strokeWidth={1.6} aria-hidden="true" />;
  const live = loaded && !image && automatic && project.files.some(file => /\.(html?|jsx|tsx|vue|svelte)$/i.test(file.name));
  return <span ref={element} className={`home-card-art thumb-${kind}`}>
    {live ? <ProjectCardPreview projectId={project.id} fallback={fallback} /> : fallback}
  </span>;
}
