# Rename design tournament

The [interactive study](rename-tournament.html) contains three bounded prototypes. Each was rendered in Chromium at 1100 × 420 and exercised with a synthetic script name. The actual Runium baseline and adaptation were also rendered at 1440 × 900.

| Candidate | Interaction | Assessment |
| --- | --- | --- |
| A: existing dialog | Edit full name and save | Clear confirmation, but interrupts the workspace and allows accidental suffix changes. |
| B: reference inline | Edit selected stem in the tree | Fast and spatially stable; follows the observed VS Code rename. Suffix change is not separately explained. |
| C: Runium adaptation | Inline stem, separate extension control and confirmation, contextual actions | Preserves fast rename and makes language changes explicit. Uses existing filesystem move and reference repair. More controls require accessible labels and focus handling. |

Selected C for the product. The reference prototype is a simplified interaction study, not VS Code source. Browser acceptance covers menu focus, dismissal, rename, cancel and confirmation. The real app also checks destination conflicts.

Evidence: [baseline dialog](runium-rename-before.png), [reference prototype](rename-reference-inline.png), [candidate overview](rename-tournament.png), [Runium menu](runium-file-actions.png), [Runium inline rename](runium-inline-rename.png).
