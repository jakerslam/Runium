import { ArrowDownToLine, BookOpen, Files, GitBranch, Plug, Settings, Trash2 } from "lucide-react";

const pages = {
  development: { title: "Development", description: "Track tasks, review changes and coordinate project work.", icon: GitBranch },
  library: { title: "Library", description: "Browse, organize and reopen your local projects.", icon: BookOpen },
  trash: { title: "Trash", description: "Restore deleted projects or permanently remove them.", icon: Trash2 },
  import: { title: "Import", description: "Bring existing work into a new local project. Your other projects stay unchanged.", icon: ArrowDownToLine },
  templates: { title: "Templates", description: "Choose a starting point for your next project.", icon: Files },
  integrations: { title: "Integrations", description: "Configure optional connections for your workspace.", icon: Plug },
  settings: { title: "Settings", description: "Manage your local profile, appearance and workspace.", icon: Settings },
} as const;

export function HomePageHeader({ page }: { page: keyof typeof pages }) {
  const { title, description, icon: Icon } = pages[page];
  return <header className="home-page-heading">
    <span className="home-page-icon" aria-hidden="true"><Icon size={21}/></span>
    <div><h1>{title}</h1><p>{description}</p></div>
  </header>;
}
