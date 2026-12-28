import type { TaskFrictionReference } from "./model";

// Links are display-only locators. Resolving one never grants project access.
export function parseFrictionReference(value: string): TaskFrictionReference {
  const match = /^https:\/\/github\.com\/jakerslam\/Runium\/issues\/(\d+)\/?$/i.exec(value.trim());
  const issueNumber = Number(match?.[1]);
  if (!match || !Number.isSafeInteger(issueNumber) || issueNumber < 1)
    throw new Error("Enter a Runium GitHub issue URL.");
  return { kind: "runium_friction", issueNumber, url: "https://github.com/jakerslam/Runium/issues/" + issueNumber };
}

export function validateFrictionReferences(items: TaskFrictionReference[]): TaskFrictionReference[] {
  if (!Array.isArray(items) || items.length > 20) throw new Error("Too many friction references.");
  const unique = new Map<number, TaskFrictionReference>();
  for (const item of items) {
    const parsed = parseFrictionReference(item.url);
    if (item.kind !== parsed.kind || item.issueNumber !== parsed.issueNumber) throw new Error("Invalid friction reference.");
    unique.set(parsed.issueNumber, parsed);
  }
  return [...unique.values()];
}
