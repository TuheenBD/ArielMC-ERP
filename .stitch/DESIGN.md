---
name: ArielMC Enterprise Resource Planning System
colors:
  surface: '#ffffff'
  surface-dim: '#f0f4f1'
  surface-bright: '#ffffff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#faf9f5'
  surface-container: '#f0f4f1'
  surface-container-high: '#e7ede8'
  surface-container-highest: '#dde3dd'
  on-surface: '#1a1a1a'
  on-surface-variant: '#6b7269'
  inverse-surface: '#1f3a2e'
  inverse-on-surface: '#faf9f5'
  outline: '#dde3dd'
  outline-variant: '#c8d3cb'
  surface-tint: '#c9a86a'
  primary: '#1f3a2e'
  on-primary: '#ffffff'
  primary-container: '#f0f4f1'
  on-primary-container: '#1f3a2e'
  inverse-primary: '#c9a86a'
  secondary: '#c9a86a'
  on-secondary: '#172d24'
  secondary-container: '#f8f6f2'
  on-secondary-container: '#8a6d3b'
  tertiary: '#2c5240'
  on-tertiary: '#ffffff'
  tertiary-container: '#e7ede8'
  on-tertiary-container: '#172d24'
  error: '#b3261e'
  on-error: '#ffffff'
  error-container: '#fef2f2'
  on-error-container: '#991b1b'
  primary-fixed: '#172d24'
  primary-fixed-dim: '#091510'
  on-primary-fixed: '#ffffff'
  on-primary-fixed-variant: '#c8a96a'
  secondary-fixed: '#c8a96a'
  secondary-fixed-dim: '#8a6d3b'
  on-secondary-fixed: '#12231b'
  on-secondary-fixed-variant: '#1f3a2e'
  tertiary-fixed: '#e7ede8'
  tertiary-fixed-dim: '#c2d1c7'
  on-tertiary-fixed: '#1a1a1a'
  on-tertiary-fixed-variant: '#3a3a3a'
  background: '#faf9f5'
  on-background: '#1a1a1a'
  surface-variant: '#f0f4f1'
typography:
  display-lg:
    fontFamily: Montserrat
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Montserrat
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.015em
  title-lg:
    fontFamily: Montserrat
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 22px
    letterSpacing: -0.01em
  body-base:
    fontFamily: Open Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-bold:
    fontFamily: Open Sans
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 19px
    letterSpacing: 0em
  label-caps:
    fontFamily: Montserrat
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.08em
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  full: 999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  4xl: 48px
---

# Design System: ArielMC™ ERP (`erp.arielmc.com`)

## 1. Visual Theme & Atmosphere
**ArielMC™ ERP** (`Ariel Marketing & Communications Limited`) is the sovereign global sourcing, costing, and supply-chain backbone operating across Bangladesh (`ARIEL_BD`), UK (`ARIEL_UK`), USA (`ARIEL_US`), EU (`ARIEL_EU`), and Australia (`ARIEL_AU`) trading stations. Its Light-first default canvas (`--background: #FAF9F5` Ivory White) frames elevated `#FFFFFF` financial/order cards and hairline `#DDE3DD` tables, while anchoring the persistent left rail in **ArielMC Sourcing Forest** (`#1F3A2E`) with **Champagne Sourcing Gold** (`#C9A86A` / `#C8A96A`) active indicators.

Across Light Mode, Dark Mode (`#091510` canvas / `#12231B` cards / `#2C5240` borders), and 8 user-selectable enterprise palettes (`crm-green` Heritage Leather & Sand default, `royal-blue`, `hydrangea`, `california-beaches`, `mossy-hollow`, `ink-wash`, `fresh-peach`, `stormy-morning`), every currency conversion, FOB/BDT margin, BOM line, and CBM table maintains strict `font-variant-numeric: tabular-nums`.

---

## 2. Color Palette & Roles

### Light-First Foundation (`src/app/globals.css`)
* **Light Ivory Workspace (`#FAF9F5` — `--background`, `--crm-bg`):** Uniform workspace ground across all 8 palettes in Light Mode.
* **Pure Card Surface (`#FFFFFF` — `--card`, `--popover`, `--input`):** Elevated costing modules, sales order sheets, FX tickers, and Proforma Invoice drawers.
* **ArielMC Sourcing Forest (`#1F3A2E` — `--primary`, `--brand-forest`):** Persistent left navigation chrome, active primary actions, and high-authority badges (with `#2C5240` hover and `#172D24` deepest rail tier).
* **ArielMC Sourcing Gold (`#C9A86A` / `#C8A96A` — `--accent`, `--ring`):** Focus rings, selection highlights (`selection:bg-[#C9A86A] selection:text-[#1F3A2E]`), active sidebar items, and dark CTA fills pairing `#12231B` ink for WCAG legibility.
* **Light Sage Surface (`#F0F4F1` / `#E7EDE8` — `--secondary`, `--muted`):** Table alternate bands and filter wells separated by `#DDE3DD` (`--crm-line`) borders.

### Sovereign Dark Mode Parity (`html[data-mode="dark"]`)
* Switches `--background` cleanly to `--crm-dm-bg` (`#091510`), `--card` to `#12231B`, `--secondary` to `#162B22`, `--border` to `#2C5240`, `--muted-foreground` to `#C2D1C7`, and semantic status inks to `#93C5FD` (info), `#FCD34D` (amber), `#FDA4AF` (alert crimson `#B3261E`), and `#D8B4FE` (purple).

---

## 3. Typography Rules
* **Headings & Module Titles (`Montserrat`, 500–800):** Loaded via Google Fonts in `src/app/layout.tsx` (`Montserrat:wght@500;600;700;800`) for module banners, station badges, and uppercase command section labels.
* **Operational Copy & Tables (`Open Sans`, 300–700):** Applied cleanly at `13px–14px` with global `font-variant-numeric: tabular-nums` so BDT, USD, GBP, EUR, and AUD ledgers stay vertically aligned.
* **Touch Zoom Protection (`<= 767px`):** Enforces `font-size: 16px !important` on all text inputs, selects, and textareas to prevent iOS Safari viewport zoom.

---

## 4. Component Stylings
* **Fixed Sidebar (`Sidebar.tsx`):** Branded vertical rail housing the white-framed `/icons/erp-192.png` tile, multi-station selector (`ARIEL_BD`, `ARIEL_UK`, `ARIEL_US`, `ARIEL_EU`, `ARIEL_AU`), 19 command modules (`DASHBOARD`, `STATIONS`, `BUYERS`, `FACTORIES`, `PRODUCTS`, `RND`, `CRM`, `SALES`, `ORDERS`, `LOGISTICS`, `INVENTORY`, `FINANCE`, `REPORTS`, `ECOM`, `POS`, `COMMUNICATIONS`, `MARKETING`, `DOCUMENTS`, `UTILITIES`), and quick communication channels modal.
* **Top Command Header (`Header.tsx`):** Sticky single-row bar housing live multi-currency switcher & FX refresh, favorite pages bookmark menu, global SKU/PO/Buyer search trigger, theme & Light/Dark/System switcher, notification center, ArielMC AI assistant button, and Founder/Operator profile menu.
* **Zero-Flash Security & PWA Chrome:** Pre-hydration scripts apply `arielmc_shared_theme` / `arielmc_shared_mode` cookies before paint and enforce `data-pwa-locked="1"` (`AppLockGate.tsx` WebAuthn Face ID / Passkey + 15-minute `IdleWarningBanner.tsx` countdown) on standalone launches.

---

## 5. Layout Principles
* **Locked Desktop Shell (`lg:overflow-hidden`):** Desktop viewports lock `html, body` to `h-full` with independent scrollable main canvas alongside the fixed sidebar, switching cleanly to fluid vertical scrolling (`overflow-y: auto`) below `1024px`.
* **Consistent Radius & Hairline System:** Standard `0.75rem` (`12px`) `--radius` across cards, inputs, and buttons separated by `1px` `--crm-line` (`#DDE3DD`) dividers.

---

## 6. Stitch Generation Notes
* Keep ERP workspaces rooted in **Warm Ivory `#FAF9F5` + Crisp White `#FFFFFF` cards**, paired strictly with the **`#1F3A2E` Sourcing Forest sidebar** and **`#C9A86A` Gold active indicators** (`#091510` / `#12231B` for Dark Mode previews).
* Enforce **`tabular-nums`** across all FOB Chittagong quotes, factory PO amounts, BDT conversions, and margin percentages, and preserve exact **`ArielMC™ ERP`** / **`Ariel Marketing & Communications Limited`** legal attribution.
