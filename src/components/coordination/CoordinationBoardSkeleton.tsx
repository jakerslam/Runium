import { BOARD_COLUMNS } from "../../runtime/coordination/boardModel";

function SkeletonCards() {
  return (
    <ul className="dc-card-list">
      <li className="dc-skeleton-card" />
      <li className="dc-skeleton-card dc-skeleton-card-short" />
    </ul>
  );
}

export function CoordinationBoardSkeleton() {
  return (
    <div className="dc-board-scroll" aria-busy="true" aria-label="Loading task board">
      <div className="dc-board dc-board-skeleton">
        {BOARD_COLUMNS.map(column => (
          <section key={column.key} className={`dc-column dc-column-${column.tone}`} aria-hidden="true">
            <div className="dc-column-head">
              <span className={`dc-column-dot dc-column-dot-${column.tone}`} />
              <h2>{column.label}</h2>
            </div>
            <SkeletonCards />
          </section>
        ))}
      </div>
    </div>
  );
}