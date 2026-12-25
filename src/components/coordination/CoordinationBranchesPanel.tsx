import type { BranchStatus } from "../../runtime/coordination/model";

export function CoordinationBranchesPanel({ branches }: { branches: BranchStatus[] }) {
  if (!branches.length) {
    return (
      <p className="dc-empty">No open pull request branches loaded. Connect a GitHub repository to inspect active branches.</p>
    );
  }

  return (
    <table className="dc-table">
      <thead>
        <tr>
          <th>Branch</th>
          <th>Base</th>
          <th>Ahead</th>
          <th>Behind</th>
          <th>Head SHA</th>
          <th>Status</th>
          <th>Checked</th>
        </tr>
      </thead>
      <tbody>
        {branches.map(branch => (
          <tr key={branch.name}>
            <td><code>{branch.name}</code></td>
            <td><code>{branch.baseBranch}</code></td>
            <td>{branch.status === "unknown" ? "—" : `+${branch.aheadBy}`}</td>
            <td>{branch.status === "unknown" ? "—" : `-${branch.behindBy}`}</td>
            <td><code>{branch.headSha.slice(0, 7)}</code></td>
            <td><span className={`dc-pill dc-branch-${branch.status}`}>{branch.status}</span></td>
            <td>{new Date(branch.lastCheckedAt).toLocaleTimeString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}