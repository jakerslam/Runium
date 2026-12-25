import { LayoutGrid, List, Search } from "lucide-react";
import { BOARD_COLUMNS } from "../../runtime/coordination/boardModel";
import { BLOCKER_KIND_SHORT } from "../../runtime/coordination/taskPresentation";
import type { TaskListFilters, TaskPresentationMode } from "../../runtime/coordination/taskSelectors";

export function CoordinationTaskToolbar({
  presentation,
  onPresentationChange,
  filters,
  onFiltersChange,
}: {
  presentation: TaskPresentationMode;
  onPresentationChange: (mode: TaskPresentationMode) => void;
  filters: TaskListFilters;
  onFiltersChange: (next: TaskListFilters) => void;
}) {
  return (
    <div className="dc-task-toolbar" role="region" aria-label="Task filters">
      <label className="dc-task-search">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          value={filters.search}
          onChange={e => onFiltersChange({ ...filters, search: e.target.value })}
          placeholder="Search tasks"
          aria-label="Search tasks"
        />
      </label>
      <select
        aria-label="Filter by column"
        value={filters.column}
        onChange={e => onFiltersChange({ ...filters, column: e.target.value as TaskListFilters["column"] })}
      >
        <option value="all">All columns</option>
        {BOARD_COLUMNS.map(col => (
          <option key={col.key} value={col.key}>{col.label}</option>
        ))}
      </select>
      <select
        aria-label="Filter by priority"
        value={filters.priority}
        onChange={e => onFiltersChange({ ...filters, priority: e.target.value as TaskListFilters["priority"] })}
      >
        <option value="all">Any priority</option>
        <option value="urgent">Urgent</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
      <select
        aria-label="Filter by contributor"
        value={filters.actorKind}
        onChange={e => onFiltersChange({ ...filters, actorKind: e.target.value as TaskListFilters["actorKind"] })}
      >
        <option value="all">Any contributor</option>
        <option value="human">Human</option>
        <option value="codex">Codex</option>
        <option value="claude">Claude</option>
        <option value="gemini">Gemini</option>
        <option value="agent">Agent</option>
      </select>
      <select
        aria-label="Filter by blocker type"
        value={filters.blockerKind}
        onChange={e => onFiltersChange({ ...filters, blockerKind: e.target.value as TaskListFilters["blockerKind"] })}
      >
        <option value="all">Any blockers</option>
        <option value="none">No blockers</option>
        {(Object.keys(BLOCKER_KIND_SHORT) as Array<keyof typeof BLOCKER_KIND_SHORT>).map(kind => (
          <option key={kind} value={kind}>{BLOCKER_KIND_SHORT[kind]}</option>
        ))}
      </select>
      <select
        aria-label="Filter by identity verification"
        value={filters.identityVerification}
        onChange={e => onFiltersChange({ ...filters, identityVerification: e.target.value as TaskListFilters["identityVerification"] })}
      >
        <option value="all">Any identity confidence</option>
        <option value="unassigned">Unassigned</option>
        <option value="verified_provider">Verified provider</option>
        <option value="local_session">Local session claim</option>
        <option value="self_reported">Self-reported</option>
      </select>
      <select
        aria-label="Filter by merge readiness"
        value={filters.mergeReadiness}
        onChange={e => onFiltersChange({ ...filters, mergeReadiness: e.target.value as TaskListFilters["mergeReadiness"] })}
      >
        <option value="all">Any merge state</option>
        <option value="ready">Ready to merge</option>
        <option value="pending">Checks pending</option>
        <option value="blocked">Merge blocked</option>
        <option value="unknown">Merge unknown</option>
        <option value="requires_authorization">Needs authorization</option>
      </select>
      <div className="dc-view-toggle" role="group" aria-label="Task presentation">
        <button
          type="button"
          aria-pressed={presentation === "board"}
          aria-label="Board view"
          onClick={() => onPresentationChange("board")}
        >
          <LayoutGrid size={16} aria-hidden="true" /> Board
        </button>
        <button
          type="button"
          aria-pressed={presentation === "list"}
          aria-label="List view"
          onClick={() => onPresentationChange("list")}
        >
          <List size={17} aria-hidden="true" /> List
        </button>
      </div>
    </div>
  );
}