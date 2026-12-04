# Design guidelines

## Scope

SS Lotus uses the owned shadcn/Radix source in `src/components/ui` for reusable controls and overlays. This is a component foundation, not a visual redesign: the existing light-only SS Lotus system remains the source of truth.

## Tokens

`src/features/application/design-tokens.css` is the single value source for palette, typography, radius, shadows, layers and spacing. `src/features/application/theme.css` imports it, provides the Tailwind v4 bridge, and owns application composition. The root App Router layout imports the bridge; screen and layout composition lives in features.

| Concern | Contract |
| --- | --- |
| Typography | `Mulish, system-ui, sans-serif` for interface and headings. |
| Page surface | `#f6f7f5` background with `#27332e` text. |
| Primary action | `#356b56` with white text. |
| Supporting green | `#173b30` shell and `#edf4ef` soft surfaces. |
| Accent | `#a07138` for Buddhist/ceremony emphasis. |
| Error | `#8c3f39` destructive/error states. |
| Field border | `#d7ddd8`. |
| Surface border | `#e3e9e5`. |
| Radius | 8px compact, 10px controls, 16px panels and sheets. |
| Spacing | Primitive scale: 4, 8, 12, 16, 20, 24, 32, 40, 48px. Semantic roles: label→field 8px, field/action group 16/8px, panel 24px desktop/16px mobile, section 32/24px, page 40/16px, dialogs 24/16px. |

Do not add a dark mode, replace Mulish with a shadcn preset font, or substitute the palette with default neutral tokens unless the product design is intentionally changed.

Use the semantic token role rather than a new literal where it applies: `--field-label-gap`, `--field-group-gap`, `--action-gap`, `--panel-padding`, `--section-gap`, `--page-padding`, and dialog/footer tokens. Tailwind utilities such as `p-panel`, `p-dialog`, `gap-action`, and `gap-field-group` are bridges to the same values. Do not override Tailwind's global `--spacing`: it would also alter sizing utilities. Keep the existing literal breakpoints (768/780/1000px), PDF/reader dimensions, grid minimums, sidebar widths, and measured dock offsets as feature geometry rather than design-scale tokens.

## Logo

The brand mark is the "Tử kim" lotus seal (`src/components/brand/lotus-seal.tsx`): cream disc, deep-green and gold rings, green leaves, aubergine petals and a gold-lit core. Use `LotusSeal` for brand placements (sidebar, login, public header) and `public/icon.svg` (declared in the root layout metadata) for the favicon. `LotusIcon` is the one-colour outline for watermarks. The seal's aubergine and gold values are artwork, not UI tokens: do not use plum in buttons, badges or text. Next to the "SS Lotus" wordmark the seal is `aria-hidden`; pass `title` only where it is the sole brand text.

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

The approved reference is `plans/households-ui-mockup/`. Search is the landing view; creating a household opens a separate draft view from the primary Thêm hộ action in the page header, next to the season pill. The Cầu An search runs while typing: it waits 350ms after the last keystroke, keeps the previous results visible until the newer ones arrive, ignores stale responses, and Enter or Tìm kiếm searches immediately; emptying the field clears the results. Creating a household uses the same `FamilyOperationDialog` as the household page: Thêm gia đình in the page actions (and a Thêm gia đình đầu tiên button in the empty state) opens a modal; each family card has its own Thêm thành viên button that opens the member modal with that family fixed (the modal title reads "Thêm thành viên cho gia đình <address>" on one line, ending a long address with an ellipsis and showing the full address as a tooltip; there is no family picker). In the family card header a long address wraps while the count and the Thêm thành viên button stay on the right, on both the create view and the household page. Families are laid out side by side (one column below 760px) and each member list scrolls inside its card with a visible drop zone, so a member can be dragged to another family without scrolling away. Thêm thành viên is a bulk editor (`MemberRowsEditor`): it opens with five blank rows and opens another whenever the last row is typed in; one row per person with name and dharma name, Enter moves to the next field and opens a new row after the last one, pasting several lines (tab or comma separated, for example from a spreadsheet) fills one row each, and the confirm button reads Thêm N thành viên. The dialog has no birth-year field. There are no inline forms. Cầu An and Hương linh share one page pattern: `PageHeader`, one large search field with a hint line, a list card and a designed empty state. Hương linh adds filter chips (Tất cả, Có hộ liên kết, Chưa liên kết, Giỗ trong tháng này) with counts. Person names are displayed in title case (`toDisplayName`); stored values and addresses are unchanged. Results show household code, family addresses/counts and the household head.

Household detail uses compact family cards with member selection, dharma names, birth years and drop zones. The household header card owns identity (code badge, head, family and member counts, booking status), the primary Đặt lịch Cầu An action, and Hoàn tác / Lưu thay đổi only while there are unsaved changes. Thêm gia đình and Gộp (two or more families) sit in the family section heading; Thêm thành viên is on each family card. A sticky selection bar appears only while members are selected and offers Chuyển, Tách, Lưu trữ and clear selection. Tabs switch between Thành viên and Hương linh và lịch sử. Contextual dialogs collect fields instead of permanently displaying operation forms. Booking remains disabled until the canonical household has been saved. The booking dialog shows a five-column grid of lunar days followed by the selected day's three periods. Keep dialog header/footer fixed and scroll its body. Scoped composition styles live in `src/features/application/household-workspace.css`, imported by `theme.css`.

## Accessibility

Dialogs and sheets show a title and their fields only: no explanatory description line under the title. Keep a line only when it is data (for example the current booking) or a safeguard the user must read (destructive confirmations, upload size and retry guidance). Dialogs without a description pass `aria-describedby={undefined}`.

Use primitive-provided semantics and keyboard handling rather than rebuilding overlays manually. Provide a visible `Label` or an accessible name for each field and action. Keep lifecycle safeguards when saving: destructive/cancel actions must not close a pending form, and focus should return to the opening action after a sheet or dialog closes.

## Responsive behavior

Preserve the existing 768px shell breakpoint and 780px catalog/workflow breakpoint. Mobile layout changes should reorganize available space without changing routes, data payloads, Lunar date rules, or browser-side Supabase authentication.

## Application navigation

Screens below a list use a `Breadcrumb` (`src/components/layout/breadcrumb.tsx`) instead of a back button: Cầu An › Hộ #n on the household page and Cầu An › Thêm hộ mới while creating a household. Earlier items link or return to the parent; the last item is the current page. The create view has no intro block.

The landing page is the Cầu An household search; there is no overview page (`/overview` redirects to `/households`). Pages start directly with search or settings content. Pages do not repeat a visible title or eyebrow: the header bar names the pagoda and the sidebar names the section. `PageHeader` (`src/components/layout/page-header.tsx`) renders a visually hidden `h1` for assistive technology plus right-aligned page actions. Do not add a large introductory hero. Place create/import/management actions beside the relevant content. Detail pages retain the household or document identity and its useful metadata.

The application sidebar is a flat deep-green column with the lotus seal, grouped navigation (Nghi lễ: Cầu An, Hương linh; Chung: Cài đặt, Thư viện) with a lighter background and a gold icon on the current item, and the signed-in account with sign-out at the bottom. The page header bar at the top shows the active pagoda (initial mark, name, "Chùa đang quản trị") and, only for accounts with more than one pagoda, the Đổi chùa switcher on the right; on mobile it also holds the menu button. It is available on all non-login screens. The sidebar has a fixed width and no collapse toggle. At 768px and below it becomes a menu drawer opened from the header, with the bottom navigation bar alongside.

## Library browsing

The public library (`/thu-vien`, `/thu-vien/[documentId]`) has its own brand header (`PublicLibraryHeader`: seal, wordmark, Tài liệu link, Đăng nhập quản trị) and never shows the admin sidebar. The catalog opens with a visible title, a large search field, a single scrolling row of category chips (a compact select at 780px and below) and a grid of document cards with a category-coloured cover and the outline lotus watermark. Cover colours cycle by category position and are not stored data.

The admin library opens with published books grouped in category order, a category filter with published counts, and search across title, author, and filename (including Vietnamese queries without accents). Book titles and the Xem action open the existing public reader. Both library lists keep search and category filters together in one sticky surface at the top of the shell's content scroll area. Desktop categories use horizontal wrapping chips; at 780px and below, a compact category select keeps the sticky area short. Detail-reader navigation retains its separate layout.

Công cụ quản lý opens a task chooser instead of scrolling to a management section below the books. It offers single PDF upload, batch upload, category management, and interrupted-upload handling. Uploads open their own sheet/dialog; categories and maintenance use separate views within the management dialog, with a back action. Keep the dialog header/footer fixed and scroll only its body. Block closing or changing the management view while a mutation is pending. Closing tools restores focus to their trigger and preserves the catalog's search/category filters. A badge on the trigger counts pending/cleaning/deleting records. Keep the PDF size/retry guidance beside upload tools. Preserve all existing lifecycle safeguards and permissions.
