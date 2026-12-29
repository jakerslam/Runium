import { HomePageHeader } from "./HomePageHeader";
import { useState } from "react";
import { Blocks, Bot, ExternalLink, GitBranch, Globe, Search, Server } from "lucide-react";
import { GithubMark } from "./Utilities/GithubMark";
import supabaseIcon from "../assets/brands/supabase-icon.svg";
import { loadSupabaseConnections } from "../runtime/supabaseConnections";
import { SupabaseConnectionDialog } from "./SupabaseConnectionDialog";
import { GitHubAccountPanel } from "./GitHubConnectionPanel";
import { useGitHubConnection } from "../runtime/githubConnection";

interface IntegrationsPageProps {
  onNavigate: (page: "github" | "development" | "settings") => void;
}

interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  purpose: string;
  status: string;
  statusTone: "ready" | "optional" | "experimental";
  actionLabel: string;
  onAction?: () => void;
  href?: string;
  icon: "github" | "ai" | "mcp" | "pages" | "coord" | "supabase";
}

function renderIcon(icon: IntegrationItem["icon"]) {
  if (icon === "github") return <GithubMark size={18} />;
  if (icon === "ai") return <Bot size={18} aria-hidden="true" />;
  if (icon === "mcp") return <Server size={18} aria-hidden="true" />;
  if (icon === "pages") return <Globe size={18} aria-hidden="true" />;
  if (icon === "supabase") return <img src={supabaseIcon} width={18} height={18} alt="" aria-hidden="true" />;
  return <GitBranch size={18} aria-hidden="true" />;
}

export function IntegrationsPage({ onNavigate }: IntegrationsPageProps) {
  const [supabaseConnections, setSupabaseConnections] = useState(loadSupabaseConnections);
  const [supabaseOpen, setSupabaseOpen] = useState(false);
  const [githubOpen, setGithubOpen] = useState(false);
  const [search, setSearch] = useState("");
  const github = useGitHubConnection();
  const items: IntegrationItem[] = [
    {
      id: "supabase",
      name: "Supabase",
      category: "Backend & Database",
      purpose: "Connect PostgreSQL databases, authentication, storage and backend services to your projects.",
      status: supabaseConnections.length ? `Configured (${supabaseConnections.length}) · Connection unverified` : "Not configured",
      statusTone: "optional",
      actionLabel: supabaseConnections.length ? "Manage" : "Connect",
      onAction: () => setSupabaseOpen(true),
      icon: "supabase",
    },
    {
      id: "github",
      name: "GitHub Repositories",
      category: "Source control",
      purpose: "Import repositories with branch selection, push changes, and inspect open pull requests.",
      status: github ? "Connected as " + github.login : "Not connected",
      statusTone: github ? "ready" : "optional",
      actionLabel: github ? "Manage" : "Connect",
      onAction: () => setGithubOpen(true),
      icon: "github",
    },
    {
      id: "coordination",
      name: "Development Coordination",
      category: "Runium workspace",
      purpose: "Coordinate local tasks and inspect GitHub work.",
      status: "Read-only on GitHub · Local tasks available",
      statusTone: "ready",
      actionLabel: "Open Development",
      onAction: () => onNavigate("development"),
      icon: "coord",
    },
    {
      id: "ai-providers",
      name: "AI Model Providers",
      category: "AI & Agents",
      purpose: "Connect OpenAI, Anthropic, Gemini, OpenRouter, or Ollama Cloud inside Vibe Code for project-aware change review.",
      status: "Configure per session in Vibe Code",
      statusTone: "optional",
      actionLabel: "Choose provider",
      href: import.meta.env.BASE_URL + "workspace?connect=model",
      icon: "ai",
    },
    {
      id: "mcp",
      name: "Local Companion & MCP",
      category: "AI & Agents",
      purpose: "Pair external coding agents (Codex, Claude Code, Gemini) with per-client permissions and revocation.",
      status: "Local companion required for external agents",
      statusTone: "experimental",
      actionLabel: "Set up agent",
      href: import.meta.env.BASE_URL + "workspace?connect=agent",
      icon: "mcp",
    },
    {
      id: "mcp-tools", name: "External MCP Tools", category: "AI & Agents",
      purpose: "Connect a trusted HTTP MCP server to use its tools with explicit approval.",
      status: "Project scoped", statusTone: "optional", actionLabel: "Connect tools",
      href: import.meta.env.BASE_URL + "workspace?connect=tools", icon: "mcp",
    },
    {
      id: "pages",
      name: "GitHub Pages",
      category: "Deployment",
      purpose: "Publish static production builds directly to your own GitHub Pages repository.",
      status: "Available with GitHub write token",
      statusTone: "optional",
      actionLabel: "Open Settings",
      onAction: () => onNavigate("settings"),
      icon: "pages",
    },
  ];

  const matching = items.filter(item => (item.name + " " + item.category + " " + item.purpose).toLowerCase().includes(search.toLowerCase().trim()));
  const categories = [...new Set(matching.map(item => item.category))];
  return (
    <section aria-label="Integrations" className="home-integrations">
      <HomePageHeader page="integrations" />
      <label className="rn-integration-search"><Search size={16} aria-hidden="true"/><input aria-label="Search integrations" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name or category"/></label>
      {githubOpen && <div className="home-settings"><GitHubAccountPanel/>
        <button type="button" onClick={() => onNavigate("github")}>Import a repository</button>
        <button type="button" onClick={() => setGithubOpen(false)}>Close</button>
      </div>}
      {!matching.length && <div className="home-empty"><h2>No matching integrations</h2><p>Try a provider name or category.</p><button type="button" onClick={() => setSearch("")}>Clear search</button></div>}
      {categories.map(category => <section className="home-integration-group" key={category} aria-label={category}>
        <h2>{category}</h2><div className="home-integration-grid">
        {matching.filter(item => item.category === category).map(item => (
          <article key={item.id} className="home-integration-card">
            <div className="home-integration-head">
              <span className="home-integration-icon">{renderIcon(item.icon)}</span>
              <div>
                <h2>{item.name}</h2>
                <p>{item.purpose}</p>
              </div>
            </div>
            <div className="home-integration-foot">
              <span className={`home-status-pill is-${item.statusTone}`}>{item.status}</span>
              {item.onAction ? (
                <button type="button" onClick={item.onAction}>{item.actionLabel}</button>
              ) : (
                <a href={item.href} className="home-integration-link">
                  {item.actionLabel} <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div></section>)}
      <p className="home-integration-note">
        <Blocks size={14} aria-hidden="true" /> Only genuinely implemented integrations are listed. Credentials are never written to project files or task metadata.
      </p>
      {supabaseOpen && (
        <SupabaseConnectionDialog
          connections={supabaseConnections}
          onChange={setSupabaseConnections}
          onClose={() => setSupabaseOpen(false)}
        />
      )}
    </section>
  );
}
