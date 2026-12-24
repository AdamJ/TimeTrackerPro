# Styles — Timetraked

The following rules govern style choices for UI and visual design.

## Principle

Radix for behavior, our components for appearance.

- [Radix](https://www.radix-ui.com) primitives handle focus, keyboard, dismissal, and ARIA. Don't rebuild that by hand.
- How things look is ours. It does not need to match stock shadcn/ui or Radix Themes.
- The look of Button, Card, and Dialog (corners, borders, shadows) lives in `src/styles/primitives.css`. Change its tokens there; only the default Button variant is raised, so use one per view.
- Don't restyle hand-authored CSS, or convert it to utility classes, unless asked.
- Files in `src/components/ui` are shared by every screen. Ask before editing them.

## Colors

- Use the theme tokens defined in `src/index.css` for every color.
- There are no numbered color scales. Classes like `bg-blue-9` generate no CSS, so the color silently disappears. Tailwind palette colors like `bg-blue-500` are off theme. `pnpm check:design-tokens` rejects both.

| Need | Token |
|---|---|
| Page and card surfaces | `bg-background`, `bg-card` |
| Quiet fills, headers, neutral badges | `bg-muted`, `bg-secondary` |
| Hover and stronger fills | `bg-accent` |
| Primary actions, the running task | `bg-primary`, `text-primary`, `ring-ring` |
| Success, and billable time | `text-chart-2`, `border-chart-2` |
| Errors, blocked, and unsaved work | `text-destructive`, `bg-destructive` |
| Secondary text | `text-muted-foreground` |

- Text needs 4.5:1 contrast on its background. `text-chart-2` passes on `bg-background` (5.1:1) but not on `bg-secondary` or `bg-muted` (4.25:1), so use it there for icons only.
- Never signal a state with color alone. Pair it with text or an icon.
- For a color a person picks (categories), show a blaze (`data-slot="blaze"`, colored through `--blaze`) next to the name. Don't put text on that color.
- Dark token values exist in `src/index.css`, but nothing in the app turns dark mode on yet.

## Typography and spacing

- Headings use Playfair Display and body text uses Inter, both set in `src/index.css`.
- In utility classes, use theme values for spacing and font sizes.

## Icons

- By default, use [Radix icons](https://www.radix-ui.com/icons).
- If an icon does not exist, use [Lucide](https://lucide.dev) as a fallback.
