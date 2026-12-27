# Visual craftsmanship

## Principles

1. Neutral surfaces dominate.
2. Accent colors communicate meaning.
3. Decorative active-state edge borders are prohibited.
4. Selection must be clear without being loud.
5. Prefer progressive disclosure over persistent clutter.
6. New capabilities should maintain or reduce perceived workflow complexity.
7. Every page meets the same craftsmanship standard.
8. Accessibility and functional completeness are essential.

These principles apply to all current surfaces and to future specialized studios when authorized.

## Selection

Use the shared `--rn-surface-selected` and `--rn-text-selected` tokens for selected navigation, tabs and list items. Use `--rn-surface-hover` for hover and `--rn-surface-pressed` for transient presses. Keep dimensions stable. A modest weight change or a contextual icon can supplement the surface.

In Light mode selection uses a translucent neutral dark overlay. In Dark mode it uses a translucent neutral light overlay. Green, blue and purple remain available for Simple Dev, Pro Dev and Vibe Code identity icons, meaningful actions and status.

Do not add colored edge borders, inset shadows or pseudo-element bars to mark selection. Avoid stacking tinted surfaces, colored text, icons and bold type. Use the existing tokens and components.

## Accessibility and exceptions

Preserve semantic selection attributes and keyboard navigation. Provide a visible focus indicator distinct from selection, including on selected controls. Disabled, pending and error states must remain distinguishable. Honor reduced motion.

Structural separators, input boundaries, resize handles, drag insertion and drop targets, validation and warning borders, Git diffs, and keyboard focus rings remain appropriate. A border must convey its actual purpose. Never remove a meaningful state to satisfy a visual rule.
