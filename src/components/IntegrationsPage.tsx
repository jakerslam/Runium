import { useState } from "react";
import { Blocks, Bot, Database, ExternalLink, GitBranch, Globe, Server } from "lucide-react";
import { GithubMark } from "./Utilities/GithubMark";
import { loadSupabaseConnections } from "../runtime/supabaseConnections";
import { SupabaseConnectionDialog } from "./SupabaseConnectionDialog";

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
  if (icon === "supabase") return <Database size={18} aria-hidden="true" />;
  return <GitBranch size={18} aria-hidden="true" />;
}

export function IntegrationsPage({ onNavigate }: IntegrationsPageProps) {
  const [supabaseConnections, setSupabaseConnections] = useState(loadSupabaseConnections);
  const [supabaseOpen, setSupabaseOpen] = useState(false);
  const items: IntegrationItem[] = [
    {
      id: "supabase",
      name: "Supabase",
      category: "Backend & Database",
      purpose: "Connect PostgreSQL databases, authentication, storage and backend services to your projects.",
      status: supabaseConnections.length ? `Connected (${supabaseConnections.length})` : "Not connected",
      statusTone: supabaseConnections.length ? "ready" : "optional",
      actionLabel: supabaseConnections.length ? "Manage" : "Connect",
      onAction: () => setSupabaseOpen(true),
      icon: "supabase",
    },
    {
      id: "github",
      name: "GitHub Repositories",
      category: "Source control",
      purpose: "Import repositories with branch selection, push changes, and inspect open pull requests.",
      status: "Available (token in memory only)",
      statusTone: "ready",
      actionLabel: "Import from GitHub",
      onAction: () => onNavigate("github"),
      icon: "github",
    },
    {
      id: "coordination",
      name: "Development Coordination",
      category: "Source control",
      purpose: "Inspect live GitHub issues, pull requests, branch divergence, check runs, and deployment statuses.",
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
      purpose: "Connect OpenAI, Gemini, OpenRouter, or Ollama Cloud inside Vibe Code for project-aware change review.",
      status: "Configure per session in Vibe Code",
      statusTone: "optional",
      actionLabel: "Open Workspace",
      href: import.meta.env.BASE_URL + "workspace",
      icon: "ai",
    },
    {
      id: "mcp",
      name: "Local Companion & MCP",
      category: "AI & Agents",
      purpose: "Pair external coding agents (Codex, Claude Code, Gemini) with per-client permissions and revocation.",
      status: "Experimental · local companion required",
      statusTone: "experimental",
      actionLabel: "Open Workspace",
      href: import.meta.env.BASE_URL + "workspace",
      icon: "mcp",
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

  return (
    <section aria-label="Integrations" className="home-integrations">
      <h1>Integrations</h1>
      <p className="home-subtitle">
        Manage connections actually supported by Runium. No account is required for local projects.
      </p>
      <div className="home-integration-grid">
        {items.map(item => (
          <article key={item.id} className="home-integration-card">
            <div className="home-integration-head">
              <span className="home-integration-icon">{renderIcon(item.icon)}</span>
              <div>
                <h2>{item.name}</h2>
                <small>{item.category}</small>
              </div>
            </div>
            <p>{item.purpose}</p>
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
      </div>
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
