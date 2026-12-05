# Design guidelines

## Scope

SS Lotus uses the owned shadcn/Radix source in `src/components/ui` for reusable controls and overlays. The light-only SS Lotus theme follows the approved green-to-purple lotus identity in [brand spec](branding/lotus-icon/brand-spec.md).

## Tokens

`src/features/application/design-tokens.css` is the single value source for palette, typography, radius, shadows, layers and spacing. `src/features/application/theme.css` imports it, provides the Tailwind v4 bridge, and owns application composition. The root App Router layout imports the bridge; screen and layout composition lives in features.

| Concern | Contract |
| --- | --- |
| Typography | `Mulish, system-ui, sans-serif` for interface and headings. |
| Page surface | `#f6faf7` background with `#29352f` text; cards are white. |
| Primary action | Green `#287a4b` with white text; hover uses darker green `#21653e` so contrast stays readable. |
| Brand palette | Green `#53b175`, teal `#5b897d`, purple `#69428b`, extracted from the original supplied SVG. |
| Supporting green | `#eaf6ee` surfaces with `#27623d` text. |
| Seal accents | Deep green `#173b30` for the admin sidebar and public header, gold `#a07138` for the season pill and ceremony accents; both come from the Tử kim seal. |
| Accent | Soft green `#e3f3e9` with primary green for emphasis, icons and catalog actions. Purple stays within the approved logo. |
| Error | `#8c3f39` destructive/error states. |
| Field border | `#ccd8d1`. |
| Surface border | `#dfe6e2`. |
| Radius | 8px compact, 10px controls, 16px panels and sheets. |
| Spacing | Primitive scale: 4, 8, 12, 16, 20, 24, 32, 40, 48px. Semantic roles: label→field 8px, field/action group 16/8px, panel 24px desktop/16px mobile, section 32/24px, page 40/16px, dialogs 24/16px. |

Do not add a dark mode, replace Mulish with a shadcn preset font, or substitute the palette with default neutral tokens unless the product design is intentionally changed.

Use the semantic token role rather than a new literal where it applies: `--field-label-gap`, `--field-group-gap`, `--action-gap`, `--panel-padding`, `--section-gap`, `--page-padding`, and dialog/footer tokens. Tailwind utilities such as `p-panel`, `p-dialog`, `gap-action`, and `gap-field-group` are bridges to the same values. Do not override Tailwind's global `--spacing`: it would also alter sizing utilities. Keep the existing literal breakpoints (768/780/1000px), PDF/reader dimensions, grid minimums, sidebar widths, and measured dock offsets as feature geometry rather than design-scale tokens.

## Logo

The brand mark is the "Tử kim" lotus seal (`src/components/brand/lotus-seal.tsx`): cream disc, deep-green and gold rings, green leaves, aubergine petals and a gold-lit core. Use `LotusSeal` for brand placements (sidebar, login, public header) and `public/icon.svg` (declared in the root layout metadata) for the favicon. `LotusIcon` is the one-colour outline for watermarks. `public/apple-touch-icon.png` is a 180px render of the same seal on cream. The earlier gradient app icon from `docs/branding/lotus-icon/` is no longer used by the app. The seal's aubergine and gold values are artwork, not UI tokens: do not use plum in buttons, badges or text. Next to the "SS Lotus" wordmark the seal is `aria-hidden`; pass `title` only where it is the sole brand text.

## Theme roles

Green and white lead the interface. Primary controls, focus and selected states use the darker brand green (`--primary`, with `--primary-hover` darkening primary buttons instead of reducing opacity); secondary controls use deep green on a light green surface. Bright brand green (`--brand-green`) is reserved for identity and decorative use because white on `#53b175` has only 2.65:1 contrast. Headings use `--heading-foreground` and emphasis uses `--accent-foreground`. Keep warning/error colors semantic. `--brand-gradient` records the old identity gradient and is not used for app surfaces.

`--deep-green` and `--gold` belong to the Tử kim seal: they colour the admin sidebar and public header surfaces, the brand mark and ceremony accents such as the season pill, never primary controls or text on light surfaces.

## Navigation icons

Cầu An uses Lucide `Heart`, Hương linh uses `Flame`, Thư viện `BookOpen` and Cài đặt `Settings`; no two items share an icon and none reuses the logo. Icons inherit the theme color. There is no overview item.

## No left-border accents

Never mark a card, header, list item or navigation entry with a left border or a left accent bar (including `::before` bars and nested-list guide lines). Show emphasis with background, spacing, type weight, an icon or a pill instead.

## Component use

All buttons come from the shared `Button` primitive and use the default control height (`--control-height`, 44px). Do not enlarge a button with feature CSS; search fields on Cầu An and Hương linh use the same 44px height so they align with the search button. Only compact in-table actions use `size="sm"`.

Use the existing primitives when their semantic role fits:

- `Button` for actions, including the SS Lotus `catalog` variant for catalog secondary actions.
- `Input`, `Label`, `Select`, `Checkbox`, and `RadioGroup` for fields and choices.
- `Card`, `Table`, and `Skeleton` for reusable surfaces, tables, and loading states.
- `Dialog`, `AlertDialog`, `Sheet`, and `Popover` for focus-managed overlays.

Feature CSS belongs with the owning composition stylesheet (`theme.css` or a feature-scoped stylesheet imported by it) while the app continues to use a shared stylesheet. It may size or arrange a primitive via its class or `data-slot`; it must not reintroduce generic `button`, `input`, `select`, or `label` rules that override the primitive base styles.

## Cầu An workspace

The approved reference is `plans/households-ui-mockup/`. Search is the landing view; creating a household opens a separate draft view from the primary Thêm hộ action in the page header, next to the season pill. The Cầu An search runs while typing: it waits 350ms after the last keystroke, keeps the previous results visible until the newer ones arrive, ignores stale responses, and Enter or Tìm kiếm searches immediately; emptying the field clears the results. Creating a household uses the same `FamilyOperationDialog` as the household page: Thêm gia đình in the page actions opens a modal (the empty state has no button of its own); each family card has its own Thêm thành viên button that opens the member modal with that family fixed (the modal title reads "Thêm thành viên cho gia đình <address>" wrapping onto more lines when the address is long; there is no family picker). In the family card header a long address wraps while the count and the Thêm thành viên button stay on the right, on both the create view and the household page. Families are laid out side by side (one column below 760px) and each member list scrolls inside its card with a visible drop zone, so a member can be dragged to another family without scrolling away. Thêm thành viên is a bulk editor (`MemberRowsEditor`): it opens with five blank rows and opens another whenever the last row is typed in; one row per person with name and dharma name, Enter moves to the next field and opens a new row after the last one, pasting several lines (tab or comma separated, for example from a spreadsheet) fills one row each, and the confirm button reads Thêm N thành viên. The dialog has no birth-year field. There are no inline forms. Cầu An and Hương linh share one page pattern: `PageHeader`, one large search field with a hint line, a list card and a designed empty state. Hương linh adds filter chips (Tất cả, Có hộ liên kết, Chưa liên kết, Giỗ trong tháng này) with counts. Person names are displayed in title case (`toDisplayName`); stored values and addresses are unchanged. Results show household code, family addresses/counts and the household head.

Household detail uses compact family cards with member selection, dharma names, birth years and drop zones. The household header card owns identity (code badge, head, family and member counts, booking status), the primary Đặt lịch Cầu An action, and Hoàn tác / Lưu thay đổi only while there are unsaved changes. Thêm gia đình and Gộp (two or more families) sit in the family section heading; Thêm thành viên is on each family card. A sticky selection bar appears only while members are selected and offers Chuyển, Tách, Lưu trữ and clear selection. Tabs switch between Thành viên and Hương linh và lịch sử. Contextual dialogs collect fields instead of permanently displaying operation forms. Booking remains disabled until the canonical household has been saved. The booking dialog shows a five-column grid of lunar days followed by the selected day's three periods. Keep dialog header/footer fixed and scroll its body. Scoped composition styles live in `src/features/application/household-workspace.css`, imported by `theme.css`.

## Drawer action layout

Every drawer/Sheet form keeps its action footer at the bottom of the visible drawer, even when the form is short. Header and footer do not scroll; only the middle content area scrolls. Give the form the available height with flex/grid and `min-height: 0`, prevent the footer from shrinking, and preserve mobile bottom safe-area padding. Keep submit actions inside their form or associate them with a form ID. Do not position actions immediately after the last field or use a fixed overlay that covers inputs.

## Accessibility

Dialogs and sheets show a title and their fields only: no explanatory description line under the title. Keep a line only when it is data (for example the current booking) or a safeguard the user must read (destructive confirmations, upload size and retry guidance). Dialogs without a description pass `aria-describedby={undefined}`.
Keep the shell sidebar minimum width explicit: the imported PDF viewer stylesheet also defines `.sidebar` with a 180px minimum. The app overrides it so the imported rule cannot impose a competing minimum width. Selected category labels inherit their selected foreground so labels and counts remain legible on the primary background.

Use primitive-provided semantics and keyboard handling rather than rebuilding overlays manually. Provide a visible `Label` or an accessible name for each field and action. Keep lifecycle safeguards when saving: destructive/cancel actions must not close a pending form, and focus should return to the opening action after a sheet or dialog closes.

## Responsive behavior

Preserve the existing 768px shell breakpoint and 780px catalog/workflow breakpoint. Mobile layout changes should reorganize available space without changing routes, data payloads, Lunar date rules, or browser-side Supabase authentication.

## Application navigation

Screens below a list use a `Breadcrumb` (`src/components/layout/breadcrumb.tsx`) instead of a back button: Cầu An › Hộ #n on the household page and Cầu An › Thêm hộ mới while creating a household. Earlier items link or return to the parent; the last item is the current page. The create view has no intro block.

The landing page is the Cầu An household search; there is no overview page (`/overview` redirects to `/households`). Pages start directly with search or settings content. Pages do not repeat a visible title or eyebrow: the header bar names the pagoda and the sidebar names the section. `PageHeader` (`src/components/layout/page-header.tsx`) renders a visually hidden `h1` for assistive technology plus right-aligned page actions. Do not add a large introductory hero. Place create/import/management actions beside the relevant content. Detail pages retain the household or document identity and its useful metadata.

The application sidebar is a flat deep-green column with the lotus seal, grouped navigation (Nghi lễ: Cầu An, Hương linh; Chung: Cài đặt, Thư viện) with a lighter background and a gold icon on the current item, and the signed-in account with sign-out at the bottom. The page header bar at the top shows the active pagoda (initial mark, name, "Chùa đang quản trị") and, only for accounts with more than one pagoda, the Đổi chùa switcher on the right; on mobile it also holds the menu button. It is available on all non-login screens. The sidebar has a fixed width and no collapse toggle. At 768px and below it becomes a menu drawer opened from the header, with the bottom navigation bar alongside.

## Library browsing

The public library (`/thu-vien`, `/thu-vien/[documentId]`) has its own brand header (`PublicLibraryHeader`: seal, wordmark, Tài liệu link; Đăng nhập quản trị for visitors, Vào trang quản trị for signed-in staff, plus Quản lý thư viện for library admins) and never shows the admin sidebar. The catalog opens with a visible title, a large search field, a single scrolling row of category chips (a compact select at 780px and below) and a grid of document cards with a category-coloured cover and the outline lotus watermark. Cover colours cycle by category position and are not stored data.

Library management is a sub-page of the library (`/thu-vien/quan-ly`, breadcrumb Thư viện / Quản lý) inside the same library header; the admin sidebar's Thư viện entry opens `/thu-vien`. The management page opens with published books grouped in category order, a category filter with published counts, and search across title, author, and filename (including Vietnamese queries without accents). Book titles and the Xem action open the existing public reader. Both library lists keep search and category filters together in one sticky surface at the top of the shell's content scroll area. Desktop categories use horizontal wrapping chips; at 780px and below, a compact category select keeps the sticky area short. Detail-reader navigation retains its separate layout.

Quản lý thư viện sits beside the search input (wrapping below it on small screens) and opens a task chooser instead of scrolling to a management section below the books. It offers single PDF upload, batch upload, category management, and interrupted-upload handling. Uploads open their own sheet/dialog; categories and maintenance use separate views within the management dialog, with a back action. Keep the dialog header/footer fixed and scroll only its body. Block closing or changing the management view while a mutation is pending. Closing tools restores focus to their trigger and preserves the catalog's search/category filters. A badge on the trigger counts pending/cleaning/deleting records. Keep the PDF size/retry guidance beside upload tools. Preserve all existing lifecycle safeguards and permissions.
