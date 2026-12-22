import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

function xml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

/** Build a sitemap only from a user-confirmed HTTPS deployment base URL. */
export function createWebsiteSitemap(project: Pick<SandboxProject, "files">, confirmedBaseUrl: string): string {
  let base: URL;
  try { base = new URL(confirmedBaseUrl.trim()); }
  catch { throw new Error("Enter the confirmed HTTPS deployment URL for this site."); }
  if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash || /\.html?$/i.test(base.pathname)) {
    throw new Error("Use an HTTPS site URL without credentials, a query, or a file path.");
  }
  const prefix = base.pathname.endsWith("/") ? base.pathname : `${base.pathname}/`;
  const pages = project.files
    .filter(file => file.lang === "html" && file.name.toLowerCase().endsWith(".html") && file.name.toLowerCase() !== "404.html")
    .map(file => file.name.replaceAll("\\", "/").replace(/^\/+/, ""))
    .filter(path => path && !path.split("/").some(part => !part || part === "." || part === ".."))
    .map(path => path === "index.html" ? prefix : path.endsWith("/index.html") ? `${prefix}${path.slice(0, -"index.html".length)}` : `${prefix}${path}`)
    .map(path => new URL(path.split("/").map(encodeURIComponent).join("/").replaceAll("%2F", "/"), base.origin).toString());
  if (!pages.length) throw new Error("Add at least one HTML page before creating a sitemap.");
  const rows = [...new Set(pages)].map(href => `  <url><loc>${xml(href)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}
