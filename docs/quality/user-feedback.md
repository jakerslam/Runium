# User feedback process

Runium uses public [GitHub issues](https://github.com/jakerslam/Runium/issues/new/choose) for early user feedback. The bug form asks for the goal, reproduction steps, expected and actual behavior, browser, and impact. The feature form starts from the user's task and current friction. Maintainers can use GitHub labels to separate bugs, usability reports, feature requests, and triage state.

## Privacy

Issues are public. Forms tell users not to include project source, personal data, tokens, or secrets. Runium does not upload local project contents with issue reports. A small reproduction should use synthetic content. Remove credentials and private URLs from screenshots and logs before attaching them.

## Feedback register

Keep incoming reports distinct from conclusions so one preference does not become a product requirement by itself.

| Category | Meaning | Promotion rule |
| --- | --- | --- |
| Observed problem | Reproduced defect, confusing state, or measurable delay. | Record reproduction, impact, affected workflow, and evidence. |
| Individual preference | A personal choice about layout, key bindings, or visual behavior. | Preserve as a preference until another user or workflow evidence supports a broader change. |
| Recurring pain point | Similar observed friction from multiple users or repeated sessions. | Group related issues and count independent reports; do not count duplicates as separate users. |
| Product opportunity | A workflow change supported by evidence that improves a meaningful task. | Validate scope, affected users, alternatives, and a measurable replay before implementation. |

During the first-user phase, review new issues weekly. Record the source issue, category, independent report count, severity, evidence, decision, and status in the project tracker. Close duplicates with a link to the canonical issue. Avoid collecting analytics or project data without explicit design and privacy review.

## First five users

The initial product goal is five developers who return to Runium for more than one session. For each willing participant, capture what they came to build, whether they completed edit-preview-save-export, where they paused or asked for help, and whether they returned. Ask before recording a session or retaining any project-specific details. Track task outcomes and friction, not private source code.
