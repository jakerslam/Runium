# CodePen

Direct: the classic editor exposed HTML, CSS, JS and preview together. Entering synthetic code triggered a preview build without a separate Run step. Settings opened a tabbed dialog. The preview rebuilt during the attempted interaction, so persistent runtime state was not established.

In CodePen 2.0, pen.new opened a file tree, three editor groups and a preview. Creating README.md added a Markdown block and changed the file meter from 3/3 to 4/3, with Save disabled. Blocks showed lint, processing and fingerprint stages with Build Complete. The preview menu exposed Auto-Updating, Console and a paid live preview. The editor source change attempt was not verified; no Pen was saved.

Documentation: [Preview](https://blog.codepen.io/docs/live-view/), [settings](https://blog.codepen.io/docs/pens/settings/), [view preferences](https://blog.codepen.io/docs/view-preferences/), [sharing](https://blog.codepen.io/docs/pens/sharing/). Live preview availability can depend on plan.

Adaptation: Simple Dev should keep preview prominent, indicate pending rebuilds and preserve manual control. Runium already exposes local project files across views without requiring a public save.
