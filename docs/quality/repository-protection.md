# Main branch protection

The latest audit used the repository admin-capable account. The main branch
protection endpoint returned 404 (Branch not protected), and the branch rules
endpoint returned an empty list. No settings were changed. An owner should
approve the following after the PR validation workflow has run successfully:

- Target main; require a pull request and resolved conversations.
- Require checks **Fast validation** and **Critical workspace smoke** from
  Workspace PR validation; require branches to be up to date before merging.
- Block force pushes and branch deletion. Require linear history only if the
  chosen merge strategy and release process support it.
- Use least privilege for automation; do not grant blanket bypass access.
  The current semantic release workflow pushes a version commit directly to
  main with GITHUB_TOKEN. A mandatory PR rule can block that push. Before
  enforcing it, move version changes through a reviewed release PR or use a
  narrowly scoped, audited release identity with an explicitly approved
  exception to the relevant rule. Verify a real release on a protected
  test branch first.
- Set required approvals according to available maintainers; do not require
  an unavailable reviewer for a single-owner repository. Require code-owner
  review for workflow and security boundary changes when owners are assigned.

The push workflow independently chains unit and engineering checks, browser
acceptance, production build and packaging before publishing. PR checks
complement that release chain; they do not replace it.
