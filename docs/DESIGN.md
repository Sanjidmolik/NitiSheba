# NitiSheba — Design System & User Experience Specification

## 1. Design Direction
NitiSheba communicates **trust, civic transparency, neutrality, and clarity**. It avoids dark neon gradients, cluttered pill badges, fake telemetry, and decorative animations. Note: In the React + Vite container, Bootstrap 5 layout grids/tokens are implemented via Tailwind CSS v4 utilities and semantic CSS variables (`src/index.css`).

---

## 2. Design Tokens (`src/index.css`)

### Color Palette (WCAG AA Contrast)
- `--bg-canvas`: `#FAF9F6` (Warm off-white editorial canvas)
- `--bg-surface`: `#FFFFFF` (Primary cards & tables)
- `--bg-subtle`: `#F3F1EC` (Secondary panels & disclaimer banners)
- `--border-hairline`: `#E5E2DC` (1px flat border elevation)
- `--text-primary`: `#111827` (Slate 900 primary text)
- `--text-secondary`: `#4B5563` (Slate 600 metadata & captions)
- `--accent-civic`: `#0F4C3A` (Civic Emerald — primary CTAs, active tabs, verified state)
- `--accent-hover`: `#0B3B2D` (Hover/active CTA state)

### Typography
- **Latin UI**: `'Plus Jakarta Sans'`, system-ui, sans-serif
- **Bangla UI**: `'Noto Sans Bengali'`, sans-serif
- **Numbers, Serials & Currency**: `'IBM Plex Mono'`, `font-variant-numeric: tabular-nums` (`.font-mono-tabular`)
- **Scale**: Hero `36px–42px` bold, Section `24px–30px` bold, Card `16px–18px` bold, Body `14px–16px`, Table/Meta `12px`.

### Spacing & Breakpoints
- **Container Max Width**: `1200px` (Public pages), `1320px` (Workspace shell)
- **Breakpoints**: Mobile `< 640px` (`sm`), Tablet `768px` (`md`), Desktop `1024px+` (`lg`)
- **Card Radius & Elevation**: `rounded-xl` (`12px`), `1px` solid `#E5E2DC` border (flat civic elevation, no heavy drop shadows).

---

## 3. Core UX Components
- **Strict 3-Zone Public Header** (`src/layouts/PublicLayout.tsx`): Wordmark | 4 single-line links (`Home`, `About`, `Legal Awareness`, `Contact`) | 1 primary CTA (`Open Portal`).
- **Metric Cards & Empty States** (`src/components/common/MetricCard.tsx`): Tabular KPI summaries and clear zero-state guidance.
- **Confirmation Dialogs** (`src/components/common/ConfirmDialog.tsx`): Accessible modal confirmations prior to deleting properties, terminating agreements, suspending accounts, or removing legal articles.
- **Tables, Search, Filter & Pagination**: Client + server pagination on Rent Ledger (`PaymentsView`), Admin Users, and Audit Logs, paired with real-data breakdown charts (`AdminGovernanceView`).
