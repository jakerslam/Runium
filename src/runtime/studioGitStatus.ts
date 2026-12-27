export function studioGitChangeState(head: number, work: number, stage: number) {
  const staged = stage !== head;
  const unstaged = work !== stage;
  const label = !staged && !unstaged ? "Clean"
    : staged && unstaged ? "Staged and unstaged"
      : staged ? "Staged" : "Unstaged";
  return { staged, unstaged, label };
}
