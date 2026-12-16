# NETPrep Design System

## 1. Visual Principles
- **Clarity over decoration**: Clean editorial hierarchy inspired by Linear, Notion, Coursera, and Brilliant without copying any single product.
- **No visual clutter**: No heavy gradients, no excessive glassmorphism, crisp `1px` borders, subtle elevation.
- **Accessible contrast**: Light and dark themes calibrated for extended reading and test-taking sessions.

## 2. Color Tokens
- **Brand Primary**: Deep Navy (`#0F172A`) & Indigo (`#4F46E5`)
- **Paper 1 Accent / Info**: Soft Blue (`#3B82F6` / `#EFF6FF`)
- **Paper 2 Accent / Focus**: Indigo (`#6366F1` / `#EEF2FF`)
- **Mastered / Verified**: Emerald (`#10B981`)
- **Needs Revision / Pending**: Amber (`#F59E0B`)
- **Weak Topic / Critical**: Rose (`#EF4444`)

## 3. Typography
- **Display & Headings**: `Plus Jakarta Sans` (weights 600, 700)
- **Body & Controls**: `Inter` (weights 400, 500, 600)
- **Metrics & Codes**: `JetBrains Mono` (tabular numerals for timers, scores, and counts)

## 4. Layout & Breakpoints
- `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px).
- Mobile (`< 1024px`): Dedicated bottom tab bar + slide-over navigation drawer; single-column stacked cards; thumb-friendly 44px+ touch targets.
- Desktop (`>= 1024px`): Collapsible 256px sidebar + 64px sticky top bar + responsive 12-column grid.
