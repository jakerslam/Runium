import React, { useState, type ReactNode } from "react";

function searchableText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(searchableText).join(" ");
  if (!React.isValidElement<{ children?: ReactNode; "aria-label"?: string }>(node)) return "";
  const name = typeof node.type === "function" ? node.type.name : "";
  return [name, node.props["aria-label"], searchableText(node.props.children)].join(" ");
}

export function StudioSettingsSearch({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let matches = 0;
  const sections = React.Children.map(children, child => {
    if (typeof child === "string" && !child.trim()) return null;
    const text = searchableText(child).toLowerCase();
    const visible = terms.every(term => text.includes(term));
    if (visible) matches++;
    return <div className="cp-settings-search-section" hidden={!visible}>{child}</div>;
  });
  return <>
    <div className="cp-settings-search-bar"><input className="cp-settings-search" type="search" aria-label="Search settings" placeholder="Search settings…" value={query} onChange={event => setQuery(event.target.value)} /></div>
    {sections}
    {!matches && <p role="status">No settings match this search.</p>}
  </>;
}
