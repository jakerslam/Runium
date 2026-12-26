/** Choose a readable name that remains distinct in the project library. */
export function nextProjectCopyName(name: string, existingNames: Iterable<string>): string {
  const used = new Set(Array.from(existingNames, value => value.trim().toLowerCase()));
  const base = name.trim();
  let candidate = `${base} (Copy)`;
  for (let suffix = 2; used.has(candidate.toLowerCase()); suffix++) candidate = `${base} (Copy ${suffix})`;
  return candidate;
}
