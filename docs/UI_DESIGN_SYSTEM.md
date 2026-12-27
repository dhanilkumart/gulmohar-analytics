# Gulmohar Restaurant Analytics — UI Design System

**Status:** Verified against repository source (`package.json`, `components.json`, `src/app/globals.css`, `src/components/ui/`, `src/components/layout/`, `src/components/dashboard/`).

---

## 1. Verified UI Technology Stack & Versions
- **Framework:** Next.js `16.3.4` (App Router, Turbopack), React `19.2.8`
- **Styling:** Tailwind CSS `v4` (`@tailwindcss/postcss`), `tw-animate-css` `1.4.0`, `shadcn/tailwind.css`
- **Component Library:** shadcn/ui (`4.21.0`, `radix-nova` style in `components.json`), `radix-ui` `1.6.7`, `class-variance-authority` `0.7.1`
- **Icons:** `lucide-react` `1.44.0`
- **Charts & Dates:** `recharts` `3.10.1`, `echarts` `6.1.0` / `echarts-for-react` `3.1.0`, `react-day-picker` `10.0.1`, `date-fns` `4.4.0`
- **Forms & Notifications:** `react-hook-form` `7.87.0`, `@hookform/resolvers` `5.9.1`, `zod` `4.6.2`, `sonner` `2.0.8`

---

## 2. Theme, Color Tokens & Typography
- **Global Styles:** `src/app/globals.css` (`@import "tailwindcss";`, `@custom-variant dark (&:is(.dark *));`).
- **Color System:** `oklch` CSS variables in `:root` / `.dark`, aliased in `@theme inline`:
  - Brand/Primary: `--primary`, `--primary-foreground`, `--primary-soft` (Ashirvad Gulmohar green palette)
  - Semantic: `--success` / `--success-soft`, `--warning` / `--warning-soft`, `--danger` / `--danger-soft`, `--destructive`
  - Surfaces: `--background`, `--foreground`, `--card`, `--popover`, `--muted`, `--accent`, `--border`, `--input`, `--ring`
  - Sidebar: `--sidebar`, `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-accent`, `--sidebar-border`
  - KPI Gradients: `--gradient-kpi-deep-green`, `--gradient-kpi-royal-violet`, `--gradient-kpi-ocean-blue`, `--gradient-kpi-teal`, `--gradient-kpi-flame-red`
- **Typography:** `--font-sans` (`var(--font-geist-sans)`), `--font-mono` (`var(--font-geist-mono)`), `--font-heading` / `--font-display` mapped to `--font-sans`.
- **Radius & Shadows:** `--radius-sm` through `--radius-4xl` derived from `--radius`; `--shadow-card` and `--shadow-pop`.

---

## 3. Shared Component Inventory & Import Paths

### Core Primitives (`@/components/ui/*`)
| Category | File | Key Exports / Variants |
|---|---|---|
| **Button** | `src/components/ui/button.tsx` | `Button`, `buttonVariants` (`default`, `destructive`, `outline`, `secondary`, `ghost`, `link`; sizes `default`, `sm`, `lg`, `icon`) |
| **Tabs** | `src/components/ui/tabs.tsx` | `Tabs`, `TabsList` (`variant`: `default`, `line`), `TabsTrigger`, `TabsContent` |
| **Input / Textarea** | `src/components/ui/input.tsx`, `textarea.tsx` | `Input`, `Textarea` |
| **Select** | `src/components/ui/select.tsx` | `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem` |
| **Label / Field / Form Kit** | `src/components/ui/label.tsx`, `field.tsx`, `form-kit.tsx` | `Label`, `Field`, `FormDialog`, `FormField`, `FormSection`, `FormActions` |
| **Card** | `src/components/ui/card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` |
| **Table** | `src/components/ui/table.tsx` | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` |
| **Dialog / Alert** | `src/components/ui/dialog.tsx`, `alert-dialog.tsx`, `sheet.tsx` | `Dialog*`, `AlertDialog*`, `Sheet*` |
| **Dropdown / Popover** | `src/components/ui/dropdown-menu.tsx`, `popover.tsx` | `DropdownMenu*`, `Popover*` |
| **Badge** | `src/components/ui/badge.tsx` | `Badge` (`default`, `secondary`, `destructive`, `outline`) |
| **Date / Calendar** | `src/components/ui/calendar.tsx` | `Calendar` (`react-day-picker`) |
| **Loading / Toast** | `src/components/ui/skeleton.tsx`, `sonner.tsx` | `Skeleton`, `Toaster` (`toast` from `sonner`) |

### Layout & Dashboard Primitives (`@/components/layout/*`, `@/components/dashboard/*`)
- **Shell & Page Frame:** `AppShell` (`app-shell.tsx`), `PageContainer` (`page-container.tsx`), `Sidebar` (`sidebar.tsx`), `NAV_GROUPS` (`nav-items.ts`).
- **Global Filters:** `DateRangeControl` (`date-range-control.tsx`), `ComparisonControl` (`comparison-control.tsx`), `OutletSelector` (`outlet-selector.tsx`).
- **Dashboard Kit (`src/components/dashboard/ui-kit.tsx`):** `SectionHeader`, `KpiCard` (supports delta, tone, loading), `EmptyState`, `ErrorState`.
- **Tables & Dialogs:** `DataTable` (`src/components/dashboard/data-table.tsx`), `ConfirmDialog` (`src/components/dashboard/confirm-dialog.tsx`).

---

## 4. Component Reuse & Extension Hierarchy
1. **Reuse:** Always import from `@/components/ui/*`, `@/components/layout/*`, or `@/components/dashboard/*`.
2. **Extend centrally:** If a new variant or capability is needed, add it to the central component (e.g., `buttonVariants`, `tabsListVariants`) rather than overriding with one-off page CSS.
3. **Create centrally:** Only create a new primitive in `src/components/ui/` or `src/components/dashboard/` if no existing primitive can support it. Never create page-local duplicates.

---

## 5. Existing Inconsistencies & Standardization Plan
1. **Tabs wrapping:** `menu-cost-dashboard.tsx` uses `TabsList` with `flex flex-wrap h-auto` instead of standard `TabsList` sizing. Standardize responsive tab overflow centrally in `tabs.tsx`.
2. **KPI Cards:** Some pages use `Card` directly for summary metrics instead of `KpiCard` from `ui-kit.tsx`. Gradually migrate summary cards to `KpiCard`.
3. **Tables:** Some pages use raw `Table` directly instead of `DataTable`. Standardize sortable/paginated tables on `DataTable`.


---

## Mandatory UI Review Checklist

Before marking any UI task complete:
1. **Functional verification** — Verify all actions, forms, filters, and empty/loading/error states.
2. **Visual consistency review** — Confirm spacing, alignment, typography, and colors match this design system and shared `src/components/ui/` primitives.
3. **Responsive verification** — Check desktop and mobile viewports for overflow, clipping, and wrapping.
4. **Interactive state verification** — Confirm `cursor-pointer` on clickable controls, `cursor-not-allowed` on disabled controls, and clear hover/active states.
5. **Accessibility checks** — Verify keyboard navigation and `focus-visible` rings (`focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`).
6. **TypeScript and relevant test checks** — Run `npx tsc --noEmit` and relevant tests after the final edit.

### KPI Detail Sidebar Standards

- Use client-friendly language in all KPI detail sidebars (no database fields, SQL, Prisma models, or developer expressions).
- Preserve existing KPI values, breakdowns, and missing-input disclosures.
- Include a subtle calculation information box at the bottom with **How this is calculated** and **References** pointing to the actual verification pages.
- Reference & superscript rule: omit superscripts when one combined reference is sufficient; use sequential superscripts (¹, ², ³) only when multiple distinct references require separate explanations.

### Tier 1 KPI & Currency Standards

- **Tier 1 KPI list (10 cards):** `Total Sales`, `Net Orders`, `Total Pax`, `APC`, `Average Order Value`, `Average Sales`, `Total Purchases`, `Total Consumption`, `Estimated Contribution`, `Cancelled Invoice Value` (`Net Sales` is internal-only).
- **Average Sales:** `Total Sales (GST-inclusive) ÷ inclusive calendar days` (including closed days).
- **Wastage & breakage:** Quantity-only; never deducted as monetary expenses in `Estimated Contribution` or P&L.
- **Currency formatting:** Always use `inr()` from `src/lib/format.ts` (`₹`, Indian number grouping, 2 decimal places by default).


## Table Standards
- **Sticky Column Headings**: All vertically scrollable tables must keep their `<TableHeader>` fixed at the top (`sticky top-0 z-10 bg-card`).
- **Row Hover Color**: All data table rows must use the subtle light-blue hover background `hover:bg-[#f6fbff]`.

## Standardized Right-Side Detail Sidebar (`DetailDrawer`)

All informational and financial detail drawers use `DetailDrawer`, `DetailDrawerSummary`, and `DetailDrawerSection` from `src/components/ui/detail-drawer.tsx`:
- **Width:** `w-full sm:w-[500px] sm:max-w-[500px]` (500px on desktop, full viewport width on mobile).
- **Header:** Sticky header (`border-b border-border/70 px-6 py-5`) with `20px` semibold title, muted description, and a visible right-aligned circular `Close` button (`X` icon).
- **Body:** Vertically scrollable (`flex-1 space-y-5 overflow-y-auto px-6 py-5 text-[13px]`), using `DetailDrawerSummary` (`bg-muted/30`) for primary values and `DetailDrawerSection` (`border-t border-border/60 pt-4`) for structured explanations.


---

## StandardDataTable (`src/components/data-table/`)

`StandardDataTable` is the standardized, reusable table component system for new and migrated tables, complementing the legacy `DataTable` (`src/components/dashboard/data-table.tsx`) without modifying it.

- **Exports (`src/components/data-table/index.ts`):** `StandardDataTable`, `StandardDataTableToolbar`, `StandardDataTablePagination`, `StandardDataTableFooter`, and TypeScript types (`StandardColumnDef`, `StandardFilterConfig`, `StandardDateRangeConfig`, `StandardPaginationConfig`, `StandardDataTableProps`).
- **Toolbar:** Optional title/description, debounced search, multiple dropdown filters, independent `Calendar` date-range picker dialog, and custom action buttons.
- **Sticky Header & Footer:** Uses `sticky top-0 z-10 bg-card` for headers and `sticky bottom-0 z-10 bg-card` for footers (supporting `footerCell` or custom `footer` `ReactNode` for server-aggregated totals), with `hover:bg-[#f6fbff]` row hover and contained horizontal/vertical scrolling (`maxHeight`).
- **Modes:** Supports both `"client"` and `"server"` pagination/sorting/filtering, resetting to page 1 on filter/search/date-range changes and preserving filters/sorting across page navigation.
- **States:** Built-in `Skeleton` loading rows, `EmptyState`, and `ErrorState` with `onRetry`.

---

## DateRangePickerDialog (`src/components/ui/date-range-picker.tsx`)

`DateRangePickerDialog` is the shared UI primitive for date-range selection across the dashboard header (`DateRangeControl`) and `StandardDataTableToolbar` (e.g., Gas Purchase).

- **Features:** Preset sidebar (`Today`, `Yesterday`, `Last 7 Days`, `Last 30 Days`, `This Month`, `Last Month`, `Custom Range`), 2-month `Calendar`, Start/End indicators, selected range summary, and `Cancel` / `Apply Range` (plus optional `Clear`) actions.
- **Variants:** `triggerVariant="default"` for the dashboard header, `triggerVariant="compact"` for table toolbars.
