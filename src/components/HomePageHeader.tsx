
const pages = {
  development: { title: "Development", description: "Track and coordinate project work." },
  library: { title: "Library", description: "Manage your local projects." },
  trash: { title: "Trash", description: "Restore deleted projects or permanently remove them." },
  import: { title: "Import", description: "Bring existing work into a new local project." },
  templates: { title: "Templates", description: "Choose a starting point for your next project." },
  integrations: { title: "Integrations", description: "Configure optional connections for your workspace." },
  settings: { title: "Settings", description: "Manage your local profile, appearance and workspace." },
} as const;

export function HomePageHeader({ page }: { page: keyof typeof pages }) {
  const { title, description } = pages[page];
  return <header className="home-page-heading">
    <div><h1>{title}</h1><p>{description}</p></div>
  </header>;
}
