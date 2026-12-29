export type InsightRange = 7 | 30 | 90;
export interface MergedPullRequest {
  number: number;
  title: string;
  createdAt: string;
  mergedAt: string;
  url: string;
}
export interface RepositoryInsights {
  repository: string;
  start: string;
  end: string;
  complete: boolean;
  merged: MergedPullRequest[];
  medianMergeHours: number | null;
  days: { date: string; count: number }[];
}

export function insightWindow(range: InsightRange, now = new Date()) {
  const end = new Date(now);
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - range + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function summarizeMergedPulls(repository: string, range: InsightRange, now: Date,
  records: { number: number; title: string; created_at: string; merged_at: string | null }[], complete: boolean): RepositoryInsights {
  const { start, end } = insightWindow(range, now);
  const seen = new Set<number>();
  const merged: MergedPullRequest[] = [];
  for (const item of records) {
    if (!Number.isSafeInteger(item.number) || item.number < 1 || seen.has(item.number) || !item.merged_at) continue;
    const time = Date.parse(item.merged_at);
    if (!Number.isFinite(time) || time < Date.parse(start) || time > now.getTime()) continue;
    seen.add(item.number);
    merged.push({ number: item.number, title: item.title, createdAt: item.created_at,
      mergedAt: item.merged_at, url: `https://github.com/${repository}/pull/${item.number}` });
  }
  merged.sort((a, b) => Date.parse(b.mergedAt) - Date.parse(a.mergedAt) || b.number - a.number);
  const hours = merged.map(item => (Date.parse(item.mergedAt) - Date.parse(item.createdAt)) / 3_600_000)
    .filter(value => Number.isFinite(value) && value >= 0).sort((a, b) => a - b);
  const mid = Math.floor(hours.length / 2);
  const medianMergeHours = hours.length ? (hours.length % 2 ? hours[mid]! : (hours[mid - 1]! + hours[mid]!) / 2) : null;
  const days = Array.from({ length: range }, (_, index) => {
    const date = new Date(Date.parse(start) + index * 86_400_000).toISOString().slice(0, 10);
    return { date, count: merged.filter(item => item.mergedAt.slice(0, 10) === date).length };
  });
  return { repository, start, end, complete, merged, medianMergeHours, days };
}

export interface GitHubClosedPull {
  number: number;
  title: string;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
}

export async function loadRepositoryInsights(repository: string, range: InsightRange,
  fetchPage: (page: number) => Promise<GitHubClosedPull[]>, now = new Date()): Promise<RepositoryInsights> {
  const start = Date.parse(insightWindow(range, now).start);
  const records: GitHubClosedPull[] = [];
  let complete = false;
  for (let page = 1; page <= 5; page++) {
    const rows = await fetchPage(page);
    records.push(...rows);
    // GitHub sorts by updated time. A merge cannot occur after the last update.
    const oldest = rows.at(-1);
    if (rows.length < 100 || (oldest && Date.parse(oldest.updated_at) < start)) {
      complete = true;
      break;
    }
  }
  return summarizeMergedPulls(repository, range, now, records, complete);
}
