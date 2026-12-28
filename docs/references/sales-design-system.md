# SALES design system — CRM baseline and source reference

## Approved CRM baseline

**Approved by the project owner on December 29, 2026 ([ADR-14](../decisions.md#data-forms-and-presentation)).** The SALES palette, typography and compact component styling replace the original CRM prototype styling only in those areas. CRM functionality, workflows, layouts, shell dimensions, Pipeline stage colors and WCAG 2.2 AA requirements remain unchanged.

Use the [CRM tokens](../../src/styles/_tokens.scss) and [Material theme](../../src/styles/_material-theme.scss) as described in the [architecture](../architecture.md#6-ui-dependencies-and-verification). The following examples distinguish the approved mapping from the raw extraction.

| Area | Approved CRM treatment |
|---|---|
| Palette | Plum primary `#75546D`, dark plum navigation `#5D4055`, teal accent `#147B75`, warm gray canvas `#F5F4F3` and white surfaces. Keep stage colors independent of brand and status colors. |
| Typography and density | Segoe UI with system fallbacks, 13px base, 12.5px controls, 3px card and control radii. Page headings scale from 23px to 22px at ≤1350px and 20px at ≤520px. |
| Responsive behavior | Keep [CRM breakpoints](../../src/styles/_breakpoints.scss) (NFR-04): compact spacing at ≤1350px, assistant overlay at ≤1180px, icon navigation and two-column KPIs at ≤800px, drawer navigation, single-column forms and full-width assistant at ≤520px. The assistant initially opens at ≥1280px. |
| Keyboard focus | Use a two-tone `#10635E`/white indicator and a system Highlight outline in forced colors, not the source-only `#7BC0B6` outline. |
| Borders and text | Keep light decorative dividers. Use `#706A70` for required control boundaries instead of `#D2CBCF` and for future assistant-note text instead of `#847B82`. |

## Raw SALES reference

Sections 1–5 describe the source prototype, not additional CRM requirements. Its shell dimensions, breakpoints, component layouts and low-contrast values do not override the approved mapping above. The draft label in [sales-tokens.css](./sales-tokens.css) applies to the raw extraction only. Do not import it into CRM.

**Source:** `Relay-Sales-Prototype.html` (SALES HTML prototype, 105,759 bytes).

**Source SHA-256:** `CF098ACA6BA0F531A70FA9DC2998F2110794561671AAA657B536751FEC226377`

The source stylesheet contains a base theme followed by a "Relay ERP theme" override. The values below reflect the final CSS cascade.

## 1. Visual identity

Compact enterprise desktop application: plum-colored sidebar and primary actions, restrained teal accents for links and active states, warm gray canvas, white surfaces, fine borders, small corner radii and limited shadows. The final theme uses Segoe UI rather than the earlier Inter declaration.

### Core colors

| Role | Color | Use |
|---|---|---|
| Brand primary | `#75546D` | Main action buttons, dialog header, top rule |
| Brand hover / dark | `#5D4055` | Hover, sidebar, section headings |
| Brand deep | `#493345` | Brand strip and default toast |
| Brand soft | `#EFE8ED` | User messages and metric icons |
| Accent | `#147B75` | Tabs, charts, links, assistant actions |
| Accent dark | `#10635E` | Accent hover, selected tab text and record links |
| Accent soft | `#E6F1EE` | Selected assistant tabs and bot avatar |
| Canvas | `#F5F4F3` | App background |
| Surface | `#FFFFFF` | Main cards, controls, tables and assistant |
| Heading | `#302A2E` | Page titles and totals |
| Text | `#39343A` | Body |
| Muted | `#706A70` | Secondary labels and supporting copy |
| Border | `#DEDBDD` | Card and control outlines, dividers |
| Field border | `#D2CBCF` | Input/select/textarea |
| Sidebar text | `#F5EFF3` | Navigation |
| Sidebar label | `#D3C1CE` | Group label |
| Sidebar active marker | `#80C9B7` | Inset 3px left highlight |
| Sidebar active fill | `#FFFFFF1B` | Translucent overlay on plum-dark |
| Sidebar hover fill | `#FFFFFF13` | Translucent hover |
| Sidebar active icon | `#A8DED1` | Active icon |
| Table header | `#EEECED` | Column heading surface |
| Table header text | `#5F575D` | Column heading |
| Table divider | `#EAE7E8` | Row separators |
| Table alternate | `#FCFBFC` | Even rows |
| Table hover | `#F2F7F4` | Row hover |
| Filter surface | `#F9F8F8` | Card filters |
| Dialog footer | `#FAF8F9` | Dialog footer |
| Focus (as extracted) | `#7BC0B6` | 3px general focus outline |

### Semantic statuses (do not repurpose as brand colors)

| Status | Foreground | Background |
|---|---|---|
| Neutral | `#69616A` | `#EEEBED` |
| Informational | `#1B7972` | `#E4F2EF` |
| Success | `#25744E` | `#E8F3EA` |
| Warning | `#91600C` | `#F9EFD7` |
| Error / danger | `#A33E48` | `#FAE8E8` |

Information banners use `#40665A` text, `#EDF5F1` background, `#D1E3DC` border; warning banners use `#805A17`, `#FCF5E4`, `#E9D4A6` respectively.

## 2. Typography and icons

- Font stack: `"Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif`.
- Root/body base: 13px.
- Page heading: 23px, weight 650, letter spacing -0.35px, line-height 1.16, 5px bottom margin. At <=1250px 22px, at <=700px 20px.
- Page description: 12px; at <=700px 11px.
- Brand: 20px, weight 650, letter spacing -0.55px.
- Card/section heading: 14px, weight 650; section heading uses plum-dark.
- Assistant heading: 17px, weight 650, -0.3px letter spacing.
- Dialog heading: 18px, weight 650, -0.2px.
- Metric value: 20px, weight 650, -0.4px; tabular numerals.
- Navigation: 12.5px, weight 500; active 650; 18px line height.
- Button and table body: 12.5px. Button weight 600, line-height 17px.
- Table header / form label: 11.5px and weight 650.
- Status pill: 10.75px, weight 650, 15px line height.
- Secondary microcopy: 10–12px; review small text at actual rendered size.
- Numeric amounts: right-aligned and tabular numerals; use currency/locale formatting appropriate to the application.
- Outlined icons: 18px default, 16px in navigation and buttons, 17px metric icons, 21px assistant header. Source uses currentColor, 1.75px stroke, rounded stroke ends and joins. Recreate with licensed icons; do not assume asset provenance from the source file.

## 3. Spacing, shape and depth

The source has no single spacing scale. Common values are 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 24px. Keep compact component-specific measurements for fidelity; a future standardized spacing scale is a separate decision.

| Element | Radius |
|---|---:|
| Default token | 4px |
| Buttons, cards, metrics, pills, inputs, nav items | 3px |
| Brand mark | 5px |
| Dialog | 5px |
| Chat bubble | 4px |
| User bubble | 4px 4px 1px 4px |
| Chart bar | 2px |
| Avatar | 50% |

Most buttons, cards and metrics are flat (no elevation). Floating assistant/global shadow: `0 8px 28px #3C293921`; dialog: `0 18px 60px #30222F40`; assistant overlay: `-10px 0 24px #392A3826`. Overlay scrim: `#33253180` with 2px backdrop blur for dialogs; navigation/assistant scrim `#392A3855`.

## 4. Application shell and responsiveness

| Viewport | Sidebar | Assistant | Content padding |
|---|---|---|---|
| >1250 and <1550 | 198px | 325px | 19px 20px 24px |
| >=1550 | 212px | 350px | 21px 24px 28px |
| 951–1250 | 184px | 300px | 16px 15px 22px |
| 701–950 | 184px | fixed right overlay, width min(350px, 100vw) | 16px 15px 22px |
| <=700 | 225px off-canvas drawer | fixed right overlay | 13px 12px 76px |

- Grid: fixed sidebar, flexible content (minmax(0, 1fr)), optional assistant. Close assistant removes its grid column.
- Sidebar and assistant sticky at desktop; viewport height 100dvh.
- Main content has max-width 1800px and 3px plum top border; assistant has 3px teal top border.
- Top bar gap 12px, bottom margin 16px, bottom padding 15px, 1px border.
- Metrics: four columns at wider sizes, two at <=1250px, at 951–1320px and <=950px by final breakpoint rules.
- Mobile: stacked form grids and split panels, two-column details; horizontal overflow for data tables; dialog transitions to bottom-aligned full-width sheet. Mobile modal max-height 97dvh; desktop 93dvh.

## 5. Components

| Pattern | Source styling |
|---|---|
| Primary button | Plum, white text, 1px matching border; hover plum-dark; 8px 11px padding, 7px icon gap, 3px radius. |
| Secondary / ghost | White with line border / transparent border, neutral hover; small button 5px 8px padding, 11.5px type. Danger button uses danger text and #E0BDC3 border. |
| Navigation | Plum-dark background; 8px 8px padding, 9px gap, 1px vertical margins. Active white overlay and 3px inset teal marker; icon changes separately. |
| Metric | White, 1px border, min-height 70px, 12px 10px padding, 9px gap; 32px icon square. First plum-soft, second success, third warning, fourth teal-soft. |
| Card | White, thin neutral border, 3px radius, 14px bottom margin; header 11px 13px padding, min-height 43px. |
| Tabs | 12px/600, 11px 10px 9px padding, 2px underline; active accent-dark text, accent underline and #FBFDFC surface. |
| Table | 12.5px body, 11.5px headings; 9px 10px cell padding, 46px row height (44px mobile), even-row striping and soft green hover. Horizontally scrollable. |
| Filter / search | Compact white field, 3px corners. Filter bar 9px 11px padding; selects 5px 7px; search 8px vertical input padding, 9px wrapper horizontal padding; focus-within teal border. |
| Form fields | Two columns with 11px row and 15px column gap; labels 11.5px/650, 4px label gap. Controls 8px 9px padding, 16px line-height, 3px radius. Single-column mobile. |
| Status pill | 3px radius, 3px 7px padding, 6px status dot using currentColor; display text and dot, not color alone. |
| Dialog | 900px max width, narrow 520px, 5px radius, plum header; header 13px 17px, body 16px 18px, footer 12px 18px. White title and close action. Scroll body independently. |
| Assistant | White surface, tabs accent-soft, 12px messages with 1.5 line-height; assistant bubble #F5F3F4, border #E5DFE2; user bubble brand-soft, border #E4D8DF. Bot 25px teal-soft square. Inline assistant actions use teal. |
| Alerts & feedback | Semantic status colors, attention panel #EEF1EB surface with #D9DED7 border; default toast plum-deep with white text; error toast danger background. |
| Charts | 11px track height, 2px corners; teal fill on #EAE7E9 track. Use text values alongside bars. |

## 6. Source contrast and CRM accessibility

Static contrast calculations (not a browser audit): white/plum 6.47:1; white/teal 5.10:1; muted/canvas 4.80:1; semantic pill pairs neutral 5.04, info 4.53, success 5.00, warning 4.73 and error 5.32:1. Source focus outline #7BC0B6 on white is only 2.09:1, and field border #D2CBCF on white only 1.59:1. Assistant note #847B82 on white is 4.09:1. Do not assume the prototype meets WCAG AA.

The [approved CRM baseline](#approved-crm-baseline) addresses these source contrast issues. Design approval is not a WCAG 2.2 AA conformance audit. For implementation changes, verify affected responsive states and Material overrides in the browser with axe and manual keyboard checks. Check visible focus on light and dark surfaces, Escape and focus restoration, accessible labels, error announcements, forced colors and target sizes.

## 7. Reuse across applications

1. CRM approval does not extend to other applications. Review the source values against the target application's requirements.
2. Record the source version and the target application's approved mapping in its design documentation.
3. Map semantic tokens to the target framework (Angular Material theme and SCSS, Vue, React, or another UI stack). Use the target component APIs and accessibility behaviors; avoid blindly copying prototype CSS or business logic.
4. Verify actual visual differences against the source at desktop/mobile widths, across dialogs, forms, tabs, buttons, tables, status indicators, overlays and keyboard focus.
5. Maintain brand and semantic tokens independently so later rebranding doesn't change success, warning or danger meanings.
