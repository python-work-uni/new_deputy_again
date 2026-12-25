# Deputy Mobile App (Android — Employee Account View) — UI/UX Implementation Specification

> **Source Material:**
> - **Dark Mode Walkthrough Video:** `Screen_Recording_20261225_184418_Deputy.mp4` (Android Samsung One UI gesture navigation, 1080 × 2340 px, ~411 × 891 dp viewport @ ~2.625x density, 03:28 duration, silent).
> - **Light Mode Reference Screenshots (4 root tabs):** `Home` (Festive Mode active), `Team`, `Schedule` (Day List empty state), and `Timesheets`.
>
> **Scope:** Strictly documents every screen, component, visual token, copy string, data format, interaction, loading state, and transition observed in the recording and attached Light Mode screenshots. Screens or actions whose triggers were visible but never tapped — and Light Mode states for sub-screens not included in the 4 screenshots — are explicitly noted.

---

## 1. Design System & Visual Tokens

The app supports both **Dark Theme** (deep indigo-violet dark palette) and **Light Theme** (cool lavender-tinted off-white `#F4F2F8` canvas with pure white `#FFFFFF` cards and deep royal-indigo `#381CB0` accents), controlled via system theme or `Preferences → Override theme / Dark theme`. All hex values below were sampled directly from full-resolution frames of the recording (Dark Mode) and the 4 Light Mode screenshots.

### 1.1 Color Palette (Semantic Tokens — Dark & Light Modes)

> **Light Mode Coverage Note:** Light Mode hex values marked `— (not shown)` belong to sub-screens/states not included in the 4 Light Mode screenshots (`Home`, `Team`, `Schedule` empty state, `Timesheets` pending). Implementers should derive those from the observed Light Mode semantic tokens rather than guessing unverified overrides.

#### Core Surfaces & Backgrounds
| Semantic Token | Dark Mode | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `bg.canvas` | `#140C2C` | `#F4F2F8` | Root screen background across all tabs and pushed screens. |
| `bg.canvas.grid` | `#0C0A12` | `— (not shown)` | Near-black canvas specifically for the **Schedule Week Grid** matrix area. |
| `surface.card` | `#1E1836` | `#FFFFFF` | Primary card containers (Home cards, Upcoming/Available Shifts, Availability, Timesheets weekly cards, Team News Feed cards, Team Messages container). |
| `surface.header` | `#1E1836` | `#F4F2F8` | Sticky Top App Bar (matches `bg.canvas` in Light Mode with a `1 dp` bottom divider on Team/Schedule/Timesheets), Schedule Day List area headers (`#221C3A` dark), Edit Profile section bands (`#241E3E` dark). |
| `surface.elevated` | `#282240` | `— (not shown)` | Elevated interactive surfaces: dropdown menu popups, Schedule Week Grid area pill headers (`7D - DigiPark`), selected business pill in Account Menu (`#241F3D`), date/time chips (`Sat, 26 Dec`, `7pm`), multiline comment input (`#2E2947`), Material 3 Date Picker & Confirmation Dialog (`#231E3A`). |
| `surface.secondaryButton` | `#2D2847` | `— (not shown)` | Secondary full-width button fill (`Can't work`, `Withdraw request`) and active segment in segmented control (`Available` / `Unavailable`). |
| `surface.navPill` | `#150D2C` | `#FFFFFF` | Floating bottom navigation bar pill fill (with `1 dp` border + soft ambient shadow in Light Mode). |
| `surface.badgeCount` | `#2C284C` | `#F0EEF0` | Circular numeric count badge (`5` on `All upcoming Shifts`). |
| `surface.chipSubtle` | `#140C2C` | `#F8F8FC` | Reaction/comment/attachment counter chips (`😀 0`, `💬 0`, `🖼️ 0`) inside Team News Feed cards. |
| `overlay.scrim` | `rgba(0, 0, 0, 0.55)` | `— (not shown)` | Dimmed backdrop behind Material 3 Date Picker and Edit Profile confirmation dialog. |

#### Brand, Accent & Interactive Colors
| Semantic Token | Dark Mode | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `primary.fill` | `#6048C0` | `— (not shown)` | Primary solid CTA buttons (`Save unavailability`, `Save availability`), Circular FABs (`Leave Request`, `News Feed`), Date Picker selected-day circle fill. |
| `primary.accent` | `#CCB8FF` | `#381CB0` / `#3C20B8` | Active bottom nav tab icon + label, Top App Bar navigation/action icons (`←`, `+`, `🔍`, `⋮`, `✓`, share, `☰`, today `[25]`, view-mode toggle), `See all` link, `Refresh` link, `Add area` action text, `Learn more.` inline link (`#A78BFA` dark), secondary button label text, dialog action text, Date Picker today outline ring. *(In Light Mode, Schedule's `< Fri, 25 Dec >` stepper text & chevrons also use deep indigo `#2C1868` / `#30206C`.)* |
| `primary.switchTrackOn` | `#CCB6FE` | `— (not shown)` | Material 3 toggle switch track when ON. |
| `primary.switchThumbOn` | `#140C2C` | `— (not shown)` | Material 3 toggle switch circular thumb when ON. |
| `neutral.switchTrackOff` | `#7A7782` | `— (not shown)` | Material 3 toggle switch outer pill/track when OFF (enabled). |
| `neutral.switchDisabled` | `#2A2346` | `— (not shown)` | Disabled toggle switch (`Dark theme` when `Override theme` is OFF). |
| `cta.unscheduledFill` | `#183C30` | `#D8ECDC` | `Start unscheduled shift` full-width button fill on Home clock-in card. |
| `cta.unscheduledText` | `#48DA62` | `#005A1E` | `Start unscheduled shift` button label text. |

#### Text & Iconography
| Semantic Token | Dark Mode | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `text.primary` | `#F8F8FC` | `#1C1830` / `#282040` | Primary headings, screen titles, card headers, list item primary titles, body text, big clock readout (`6:40 pm` / `7:37 pm`), active filter chip text, numeric count badge text (`5`). *(Deep indigo-navy ink in Light Mode, not pure `#000000`.)* |
| `text.muted` | `#B4B0B8` | `#606060` | Secondary/subtitle text (`DigiPark ▾`, `No scheduled shifts`, shift areas/locations, durations, break lengths, helper descriptions, empty states, form placeholders, message previews/dates, inactive bottom nav labels). |
| `text.disabled` | `#6E6A7C` | `— (not shown)` | Past/unselectable dates in Date Picker (`1`–`24`), disabled subtitle elements. |
| `text.onPillDark` | `#1E1836` | `— (not shown)` | Dark text inside medium-grey chat date pills (`05/12/26`) and `Unread Messages` banner. |
| `icon.muted` | `#8E8A9C` | `#B0B0B4` | Inactive bottom nav icons, leading row icons on detail/form screens, right chevrons (`>`). |

#### Borders & Dividers
| Semantic Token | Dark Mode | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `border.divider` | `#2C2645` | `#EDEDED` (cards) / `#DEDDE2` (Top Bar) | `1 dp` horizontal dividers inside cards, between list rows, below Top App Bar, and vertical divider between `Start` and `Finish` in New Timesheet. |
| `border.navPill` | `#322B4D` | `#E4E2E8` | `1 dp` stroke outlining the floating bottom navigation pill. |
| `border.chipInactive` | `#3C3654` (transparent fill) | `#DEDDE2` (`#FFFFFF` fill) | `1 dp` stroke around unselected Team message filter chips (`Unread`, `DM`, `Groups`, `Arch...`), chat input pill, and received chat bubble. |
| `border.chipActive` | `#CCB8FF` (fill `#2E2552`) | `#4B4074` (fill `#ECE4FF`) | `1–1.5 dp` stroke and subtle purple-tinted fill around selected Team message filter chip (`All` / active filter). |
| `border.inputUnderline` | `#8E8A9C` | `— (not shown)` | `1 dp` bottom border under text inputs on Edit Profile. |
| `border.gridLine` | `#2C2A34` | `— (not shown)` | `1 dp` vertical day-column separators in Schedule Week Grid. |

#### Semantic Status & Domain Colors
| Semantic Token | Dark Mode (Dot / Border / Fill) | Light Mode (Dot / Border / Fill) | Usage |
| :--- | :--- | :--- | :--- |
| `status.pending` / `status.requested` | Dot & Border: `#E8C06A` · Fill: `#282218` | Dot: `#C2A442` · Border: `#D4CCA0` · Fill: `#FEF8EC` | `● Requested` pill on Available Shifts; `● Pending` pill on Timesheets (`text.primary` label in both modes). |
| `status.approved` | Dot & Border: `#289460` · Fill: `#0D2B1F` | `— (not shown)` | `● Approved` pill on Timesheets. |
| `status.available` | Dot: `#2ECC71` · Border: `#246440` · Fill: `#0D2B1F` | `— (not shown)` | `● Available` pill on Availability screen. |
| `status.unavailable` | Dot: `#9C7BFF` · Border: `#4C3880` · Fill: `#20163B` | `— (not shown)` | `● Unavailable` pill on Availability screen. |
| `status.openShift` | `#BA4892` (pill) · `#E85D9C` (avatar) | `— (not shown)` | `OPEN` badge in Schedule Week Grid; pink circular person avatar for `Open Shift` in Schedule Day List. |
| `status.gridShift` | `#0C4016` (card) · `#1A5C28` (highlight) | `— (not shown)` | Shift block cards in Schedule Week Grid. |
| `status.gridPending` | `#6E6A7C` (fill) · `#FFFFFF` (text) | `— (not shown)` | Bottom-attached `PENDING` badge on Week Grid timesheet blocks. |
| `status.loadingSpinner` | `#FF685C` | `— (not shown)` | Coral-red indeterminate circular arc spinner on Timesheets and News Feed loading states. |
| `badge.shifts` | Normal: `#0E3B25` / `#FFFFFF` · Festive: `#103828` / `#C0E8D4` | Festive: `#E4F0EA` (bg) / `#186848` (tree icon) *(Normal not shown)* | Home `Shifts` card icon badge (`36 × 36 dp`, `8 dp` radius). |
| `badge.pay` / `badge.timeOff` | `#083450` (bg) · `#FFFFFF` (icon) | `— (not shown)` | Home `Pay` (`$`) and `Time off` (umbrella) icon badges (normal mode). |
| `badge.tasks` | `#4A1432` (bg) · `#FFFFFF` (icon) | `— (not shown)` | Home `Tasks` (checkmark circle) icon badge. |
| `badge.festiveRed` | `#6B1624` (bg) · `#FFFFFF` (icon) | `— (not shown)` | Festive mode `Pay` (gift box) and `Time off` (holiday character) icon badges. |
| `area.briefcase.*` | Slate `#5C6BC0`, Teal `#00A878`, Blue `#1E64D8`, Red `#D93025`, Magenta `#C511D8` | `— (not shown)` | Colored briefcase icons inside 40dp dark outlined circles on **Select area** screen. |
| `chat.systemPill` | `#625E70` | `— (not shown)` | Chat date separator pills (`05/12/26`, `11/12/26`) and full-width `Unread Messages` banner. |

#### Observed Light Mode Behavioral & Styling Notes (from the 4 Reference Screenshots)
- **Soft Card & Nav Shadows:** Unlike Dark Mode (which relies primarily on tonal surface contrast and borders), Light Mode applies subtle ambient drop shadows to `#FFFFFF` cards (`Home`, `Team`, `Timesheets`) and a stronger soft drop shadow beneath the floating `#FFFFFF` bottom navigation pill.
- **Top App Bar Blending:** In Light Mode, the Top App Bar shares the `#F4F2F8` canvas color rather than using a separate elevated tint; `Team`, `Schedule`, and `Timesheets` separate it from body content with a crisp `1 dp` `#DEDDE2` full-width bottom divider, whereas `Home` blends seamlessly into the top scroll area.
- **Schedule Date Stepper Accent:** On `Schedule` Day List View, `< Fri, 25 Dec >` renders in deep royal indigo (`#2C1868` / `#30206C`) in Light Mode (compared to white in Dark Mode), with a muted grey horizontal grab-bar handle underneath.
- **Pastel Initials Avatars (`Team`):** Initials avatars that appear crisp white with dark letters in Dark Mode (`D`, `J`, `V`, `RP`) render in Light Mode with soft pastel circle tints and matching darker initials: warm cream/beige with brown-ochre text (`D`, `J`, `RP`) and pale blush-lavender with plum text (`V`). Solid saturated avatars (`E` purple, `M` blue-indigo, `Shahab-Uddin Khan` grey silhouette) remain unchanged across both themes.
- **Festive Mode in Light Mode (`Home`):** The multicolored fairy-light string drapes identically across the top edge of the white Clock-In card with soft colored bulb halos; drifting snowflake decals render in subtle cool grey over the `#F4F2F8` background, and the `Shifts` festive badge switches to soft mint (`#E4F0EA`) with a deep forest-green Christmas tree (`#186848`).

---

### 1.2 Typography

- **Font Family:** System Android sans-serif (**Roboto** / One UI clean neo-grotesque sans-serif). All text uses standard sentence case except section micro-labels (`BUSINESSES`, `OPTIONS`, `THEME`, `TIME`, `FESTIVE`), Week Grid day headers (`MON 28 DEC`), Week Grid micro-badges (`OPEN`, `PENDING`), and Android alert dialog actions (`CANCEL`, `SAVE CHANGES`).

| Role | Size (dp/sp approx.) | Weight | Color | Alignment & Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Clock Hero Readout** | `40 sp` | Bold (700) | `text.primary` | Centered on Home hero card (`6:40 pm`). |
| **Root Screen Title** | `24 sp` | Bold (700) | `text.primary` | Left-aligned (`Home`, `Team`, `Timesheets`). |
| **Stack Screen Title** | `20 sp` | SemiBold (600) | `text.primary` | Left-aligned next to `←` back arrow (`Select area`, `Shift details`, `Upcoming shifts`, `Availability`, `Preferences`, `Edit Profile`, `News Feed`, `DigiPark`). |
| **Card / Section Header** | `18 sp` | Bold (700) | `text.primary` | Left-aligned (`Shifts`, `Pay`, `Time off`, `Tasks`, `This week`, `Monday 28 Dec`, `One off`, `Recurring`, `News feed`, `Messages`). |
| **List Row Title / Primary Value** | `16 sp` | Medium–SemiBold (500–600) | `text.primary` | Left-aligned (`Sat 26 Dec, 11:00 am – 7:00 pm`, `All upcoming Shifts`, `Elizabeth Petrova`, `Thu, Dec 24`, `Override theme`). |
| **Body / Post Copy** | `15 sp` | Regular (400) | `text.primary` | Left-aligned, ~1.4x line height (News Feed posts, Chat messages, Shift comment). |
| **Subtitle / Metadata** | `14 sp` | Regular (400) | `text.muted` | Left-aligned (`7D · DigiPark`, `11:00 am – 7:00 pm (7h 30m)`, `DigiPark ▾`, `All day`, `Every week`, `28 team members`, preference helper text). |
| **Uppercase Section Micro-Header** | `12 sp` | Medium (500) | `text.muted` | Left-aligned, wide tracking (`+0.5sp`), uppercase (`BUSINESSES`, `OPTIONS`, `THEME`, `TIME`, `FESTIVE`). |
| **Button Label** | `15 sp` | SemiBold (600) | Varies by variant | Centered (`Start unscheduled shift`, `Can't work`, `Save unavailability`). |
| **Status Pill Label** | `12–13 sp` | Medium (500) | `text.primary` | Inside pill next to 6–8dp colored dot (`Requested`, `Pending`, `Approved`, `Available`, `Unavailable`). |
| **Bottom Nav Label** | `11–12 sp` | Medium (500) | `primary.accent` (active) / `text.muted` (inactive) | Centered below 22–24dp icon. |
| **Week Grid Micro-Text** | `10–11 sp` | Medium (500) | `text.primary` | Left-aligned inside narrow 7-column shift blocks (`10:30a`, `6:00pm`, `Ryan`); wraps/clips at column width. `OPEN` / `PENDING` pill text is `9–10 sp` Bold uppercase. |

---

### 1.3 Layout, Spacing, Shape & Iconography

- **Horizontal Screen Margins:** `16 dp` outer horizontal padding for cards and standalone sections; `16–20 dp` internal horizontal padding inside cards.
- **Vertical Rhythm:**
  - `12–16 dp` vertical gap between stacked cards (Home, Upcoming Shifts, Available Shifts, Availability, Timesheets).
  - `56 dp` standard Top App Bar height (excluding Android status bar).
  - `52–60 dp` standard single-line or two-line list row touch target height.
  - Bottom clearance on root tabs: ~`96–104 dp` bottom scroll padding or scroll-under clearance for the floating bottom navigation pill.
- **Corner Radii:**
  - **Cards:** `16 dp` (Home, Upcoming Shifts, Available Shifts, Availability, Timesheets, Team News Feed cards & Messages container).
  - **Floating Bottom Navigation Bar:** `999 dp` (full pill, `~64 dp` height, `16–20 dp` horizontal margins, floating `~16 dp` above the Android gesture pill).
  - **Primary / Secondary Buttons:** `8–10 dp` (`48 dp` height, full width inside parent container).
  - **Rounded-Square Category Icon Badges (Home):** `8 dp` (`36 × 36 dp`).
  - **Segmented Control Container & Active Pill:** `8 dp` outer, `6 dp` active segment.
  - **Date/Time Chips & Text Area (`Add/Edit availability`):** `8 dp`.
  - **Status Pills & Filter Chips & Week Grid Area Headers:** `999 dp` (full pill).
  - **Week Grid Shift Block & `OPEN`/`PENDING` Badges:** `4–6 dp`.
  - **Modal Dialogs (Date Picker / Alert):** `24 dp` (Date Picker Material 3), `12 dp` (Edit Profile Alert Dialog).
  - **FABs:** `56 × 56 dp` circular (`999 dp`).
- **Elevation & Depth:**
  - *Dark Mode:* Primarily flat surface-color hierarchy (`#140C2C` canvas → `#1E1836` card → `#282240` elevated chip/popup) with subtle `1 dp` borders rather than heavy drop shadows (subtle dark shadows only on floating nav pill, dropdowns, FABs, and modal dialogs).
  - *Light Mode:* `#FFFFFF` cards sit on the `#F4F2F8` canvas with subtle soft drop shadows (`~1–2 dp` elevation), and the floating `#FFFFFF` bottom navigation pill has a soft ambient shadow plus a `1 dp` `#E4E2E8` border.
- **Dividers:** `1 dp` solid (`#2C2645` dark / `#EDEDED` inside cards & `#DEDDE2` below Top App Bar in light).
  - Full-width (edge-to-edge of card or screen) below card headers and between form sections.
  - Inset (aligned to text start, skipping leading icon/avatar) on `Select area`, `Team` messages list, and `Shift details` / `New Timesheet` sections.
- **Icon Style:** Clean Material-style vector icons (`20–24 dp`). Top App Bar icons are tinted `primary.accent` (`#CCB8FF` dark / `#381CB0` light); leading list/form icons are solid/filled `icon.muted` (`#8E8A9C` dark / `#B0B0B4` light); bottom navigation uses **filled** icons for the active tab and muted solid/outline-weight icons for inactive tabs.

---

## 2. Navigation & Information Architecture

### 2.1 Global Navigation Structure

1. **Floating Bottom Navigation Bar** (visible ONLY on the 4 root tabs; hidden on all pushed sub-screens and drawers):
   - **Geometry:** Floating horizontal pill (`margin-horizontal: 20 dp`, `margin-bottom: ~16 dp` above system gesture bar, `height: ~64 dp`, `border-radius: 999 dp`, fill `#150D2C`, `1 dp` border `#322B4D`). Scrollable screen content scrolls visually underneath the pill.
   - **Tabs (Left to Right):**
     1. **Home** — House icon + `Home`
     2. **Team** — Overlapping user/speech-bubble icon (`two people / community` style) + `Team`
     3. **Schedule** — Calendar grid icon + `Schedule`
     4. **Timesheets** — Clock face icon + `Timesheets`
   - **States:**
     - *Active:* Icon and label in `primary.accent` (`#CCB8FF`), filled icon style.
     - *Inactive:* Icon and label in `text.muted` / `icon.muted` (`#8E8A9C` / `#B4B0B8`).

2. **Top App Bar Variants:**
   - **Home Root Bar:** Left: `Home` (24sp Bold) stacked above `DigiPark ▾` (14sp muted location switcher). Right: Circular user profile photo avatar (`36 × 36 dp`, opens Account Menu).
   - **Team Root Bar:** Left: `Team` (24sp Bold) stacked above `DigiPark ▾`. Right: `+` icon and `🔍` search icon (both `#CCB8FF`).
   - **Schedule Root Bar:** Left: `☰` hamburger drawer icon + `DigiPark` (20sp SemiBold) + `⌄` downward chevron. Right: `[25]` calendar day-number jump-to-today icon + View Mode toggle icon (2-column grid icon in Day List View ↔ boxed bullet-list icon in Week Grid View).
   - **Timesheets Root Bar:** Left: `Timesheets` (24sp Bold). Right: `+` icon (`#CCB8FF`, opens New Timesheet).
   - **Standard Pushed Sub-Screen Bar:** Left: `←` back arrow (`#CCB8FF`, with circular ripple) + Screen Title (`20sp SemiBold`, optionally with `DigiPark ▾` subtitle on `News Feed` or `28 team members` subtitle on `DigiPark` chat). Right: Context-specific action (`🔍` on Select area, Share icon on Own Shift Details, `⋮` on Upcoming Shifts, `+` on Availability, `✓` on New Timesheet & Edit Profile, circular `D` avatar on DigiPark chat, or empty).

3. **Drawers & Overlays:**
   - **Account / Business Switcher Drawer:** Triggered by tapping the circular avatar on Home (`03:03`, `03:14`). Full-screen left-aligned drawer/overlay with top-right `✕`, profile header (`RYAN` / `junrong.liang.nz@gmail.com ▾`), `BUSINESSES` selector, and `OPTIONS` (`Preferences`, `Refer and earn $100`, `Logout`).
   - **Schedule Hamburger Drawer (`☰`):** Icon visible on Schedule top bar, **not tapped in recording**.

4. **Floating Action Buttons (FABs):**
   - Circular `56 × 56 dp`, fill `#6048C0`, white `+` icon, anchored bottom-right (`16 dp` from right and bottom safe area). Observed on:
     - **Leave Request** (`00:49`)
     - **News Feed** (`01:32–01:37`)

---

### 2.2 Screen-to-Screen Navigation Tree

```text
Root Tab Bar (Floating Bottom Pill)
├── [Tab 1] Home (00:00, 03:01, Festive: 03:12)
│   ├── Tap "Start unscheduled shift" ────────► Select area (00:14)
│   │                                           └── Top-right 🔍 (not tapped)
│   ├── Tap Shift row (e.g., Sat 26 Dec) ─────► Shift details [Own Shift] (00:19)
│   │                                           ├── Top-right Share icon (not tapped)
│   │                                           ├── Tap "DigiPark >" (not tapped)
│   │                                           └── Tap "Can't work" (not tapped)
│   ├── Tap "All upcoming Shifts (5)" ────────► Upcoming shifts (00:26)
│   │                                           └── Top-right ⋮ menu (not tapped)
│   ├── Tap "Available Shifts" ───────────────► Available shifts (00:31)
│   │                                           └── Tap shift card ──► Shift details [Available/Requested] (00:35)
│   │                                                                  └── Tap "Withdraw request" (not tapped)
│   ├── Tap "Timesheets" row in Shifts card ──► (not tapped from Home; reached via Tab 4)
│   ├── Tap "Pay history" / Tasks rows ───────► (not tapped in recording)
│   ├── Tap "Leave" ──────────────────────────► Leave Request [Empty State] (00:49)
│   │                                           └── Bottom-right + FAB (not tapped)
│   ├── Tap "Availability" ───────────────────► Availability (00:53)
│   │   ├── Tap top-right "+" ────────────────► Add availability (00:59)
│   │   └── Tap recurring row ("Monday") ─────► Edit availability (01:03)
│   │       ├── Tap "Every Week ▾" ───────────► Repeat Dropdown Popup (01:06)
│   │       ├── Tap "Doesn't end ▾" ──────────► End Date Dropdown Popup (01:09)
│   │       ├── Toggle "All day" OFF ─────────► Inline Time Chips [7pm] - [8pm] (01:11)
│   │       └── Tap Date Chip "Mon, 28 Dec" ──► Material 3 Date Picker Modal (01:14)
│   └── Tap Top-Right User Avatar ────────────► Account / Business Menu Overlay (03:03, 03:14)
│       ├── Tap "Preferences" ────────────────► Preferences (03:05)
│       │                                       └── Toggle Snow & Lights ON ──► Home [Festive Mode] (03:12)
│       ├── Tap Profile Header ("RYAN...") ───► Edit Profile (03:16)
│       │                                       └── Tap top-right "✓" ──► Edit Profile Alert Dialog (03:21)
│       └── "DigiPark" / "Refer and earn $100" / "Logout" (not tapped)
│
├── [Tab 2] Team (01:24)
│   ├── Tap "See all" (News feed) ────────────► News Feed [Full Screen] (01:32)
│   │                                           └── Bottom-right + FAB (not tapped)
│   ├── Tap Filter Chips (All / Unread / DM / Groups) ──► In-place list filter / Empty state (01:47–01:51)
│   ├── Tap Conversation Row ("DigiPark") ────► Channel Chat: DigiPark (01:42)
│   └── Top-right "+" / "🔍" / "DigiPark ▾" ──► (not tapped in recording)
│
├── [Tab 3] Schedule (01:52)
│   ├── Day List View (01:53, 02:41)
│   │   ├── Tap "<" / ">" date stepper ───────► Previous / Next Day in-place (01:55, 02:12)
│   │   ├── Tap Date Header ("Mon, 28 Dec") ──► Inline Expandable Month Calendar (02:44)
│   │   ├── Tap Own Shift Row ("Ryan") ───────► Shift details [Own Shift / With Comment] (02:03, 02:15)
│   │   ├── Tap Coworker Row ("Raksha") ──────► Shift details [Coworker Read-Only] (02:08)
│   │   └── Tap Top-Right View Toggle ────────► Week Grid / Matrix View (02:18)
│   └── Week Grid / Matrix View (02:18–02:40)
│       ├── Tap / Drag Week Strip Header ─────► Inline Expandable Month Calendar (02:27–02:33)
│       │                                       └── Tap date (31 / 28) ──► Updates displayed week
│       └── Tap Top-Right List Toggle ────────► Day List View (02:41)
│
└── [Tab 4] Timesheets (02:48)
    ├── Tap Top-Right "+" ────────────────────► New Timesheet (02:55)
    │                                           └── Transient "Please wait..." Dialog ──► Populated Form (02:56)
    └── Tap individual timesheet row ─────────► (not tapped in recording)
```

---

## 3. Screen-by-Screen Breakdown (Chronological)

### 3.1 Home
- **Timestamps:** `00:00–00:14`, `00:18`, `00:23–00:25`, `00:29–00:30`, `00:44–00:48`, `00:51–00:52`, `01:20–01:23`, `03:01–03:02` *(see Section 3.21 for Festive Mode variant at `03:12–03:13`, `03:26–03:27`)*.
- **Layout Hierarchy:**
  1. **Sticky Top App Bar** (`#1E1836`): Left: `Home` title + `DigiPark ▾` subtitle. Right: `36 dp` circular user profile photo avatar.
  2. **Vertically Scrollable Card Stack** (`#140C2C` canvas, `16 dp` horizontal padding, `16 dp` vertical spacing between cards):
     - **Card 1 — Clock-In / Hero Card** (`#1E1836`, `16 dp` radius, centered stack):
       - Large bold live clock: `6:40 pm` (auto-updates to `6:41 pm` at `00:10`, `6:42 pm` at `01:21`, `6:43 pm` at `03:01`).
       - Muted status caption: `No scheduled shifts`
       - Full-width button (`#183C30` fill, `#48DA62` text, `8 dp` radius, `48 dp` height): `Start unscheduled shift`
     - **Card 2 — Shifts Card** (`#1E1836`, `16 dp` radius):
       - Header row: `36 × 36 dp` dark green rounded-square icon badge (`#0E3B25`) with white calendar icon + `Shifts` (`18 sp` Bold).
       - Full-width inset divider (`1 dp`, `#2C2645`).
       - Upcoming shifts preview list (max 3 items shown, no dividers between items):
         - `Sat 26 Dec, 11:00 am – 7:00 pm` / `7D · DigiPark`
         - `Sun 27 Dec, 12:00 pm – 8:30 pm` / `Guest Experience · DigiPark`
         - `Thu 31 Dec, 9:50 am – 6:30 pm` / `Reception and 7D Cinema · DigiPark`
       - Full-width inset divider.
       - Navigation link rows (left-aligned `16 sp` Medium, generous vertical spacing, no chevrons):
         - `All upcoming Shifts` (with right-aligned circular dark pill `#2C284C` containing `5`)
         - `Available Shifts`
         - `Timesheets`
     - **Card 3 — Pay Card** (`#1E1836`, `16 dp` radius):
       - Header row: `36 × 36 dp` dark blue-teal rounded-square badge (`#083450`) with white `$` icon + `Pay`.
       - Divider.
       - Muted placeholder row: `No payslips in the last year`
       - Divider.
       - Link row: `Pay history`
     - **Card 4 — Time off Card** (`#1E1836`, `16 dp` radius):
       - Header row: `36 × 36 dp` dark blue-teal rounded-square badge (`#083450`) with white beach-umbrella icon + `Time off`.
       - Divider.
       - Link rows: `Leave`, `Availability`
     - **Card 5 — Tasks Card** (`#1E1836`, `16 dp` radius):
       - Header row: `36 × 36 dp` dark maroon/magenta rounded-square badge (`#4A1432`) with white checkmark-in-circle icon + `Tasks`.
       - Divider.
       - Link rows: `My tasks`, `Assigned tasks`, `Shift tasks`
  3. **Floating Bottom Navigation Bar** (`Home` active).
- **Async Loading Observation (`03:01` → `03:02`, `03:12` → `03:13`):** When returning to `Home` from another tab or `Preferences`, `Clock-In`, `Pay`, and `Time off` render first; the `Shifts` card asynchronously loads and inserts between the Clock-In card and `Pay` card ~1 second later.
- **Data Formats:**
  - Live clock: `h:mm am/pm` (lowercase `am`/`pm`, space before meridiem).
  - Shift preview line 1: `ddd D MMM, h:mm am – h:mm pm` (en-dash with spaces).
  - Shift preview line 2: `{Area Name} · {Location Name}` (middle dot with spaces).

---

### 3.2 Select Area (Start Unscheduled Shift)
- **Timestamps:** `00:14–00:17`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow (`#CCB8FF`), title `Select area`, right-aligned `🔍` search icon (`#CCB8FF`).
  2. **Sticky Location Sub-Header Bar** (`#1E1836` with bottom `1 dp` divider): Left-aligned muted bold label `DigiPark`.
  3. **Scrollable Area List** (`#140C2C` canvas):
     - Each row (~`68 dp` height): `40 × 40 dp` circular thin-bordered dark ring (`#322B4D` stroke) with centered filled briefcase icon in an area-specific color + `16 sp` area name + inset bottom divider aligned to text start.
     - Observed items (top to bottom):
       1. `Manager/Supervisor` (slate-blue briefcase)
       2. `Reception and 7D Cinema` (teal-green briefcase)
       3. `Guest Experience` (cobalt-blue briefcase)
       4. `Customer Service/guide/ Birthday Party` (crimson-red briefcase)
       5. `7D` (bright magenta briefcase)
       6. `Retail (Vincent)` (cobalt-blue briefcase)

---

### 3.3 Shift Details — Own Scheduled Shift (+ Loading & Shift Comment Variants)
- **Timestamps:** `00:19–00:22` (from Home), `02:03–02:05` (from Schedule Sat 26 Dec), `02:15–02:16` (from Schedule Sun 27 Dec with comment).
- **Loading State (`00:20`, `02:03`):**
  - Top App Bar shows `← Shift details` (without Share icon yet).
  - Body displays 4 icon rows with static grey rounded skeleton bars (calendar icon + 2 bars, storefront icon + 1 bar, pin icon + 2 bars, coffee cup icon + 2 bars) separated by horizontal dividers.
- **Loaded Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Shift details`, right-aligned Share icon (3 connected nodes, `#CCB8FF`).
  2. **Scrollable Detail Rows** (`#140C2C` canvas, `16 dp` horizontal padding, full-width `1 dp` dividers between sections):
     - **Row 1 (Date & Time):** Calendar icon (`#8E8A9C`) | `Saturday 26 December 2026` (`16 sp` white) / `11:00 am – 7:00 pm  (7h 30m)` (`14 sp` muted).
     - **Row 2 (Location):** Storefront icon | `DigiPark` (`16 sp` white) | Right chevron `>` (`#8E8A9C`).
     - **Row 3 (Area & Time):** Map-pin icon | `7D` (`16 sp` white) / `11:00 am – 7:00 pm` (`14 sp` muted).
     - **Row 4 (Breaks):** Coffee-cup icon | Stacked break items:
       - `Meal Break (unpaid)` (`16 sp` white) / `30 min` (`14 sp` muted)
       - `Rest Break (paid)` (`16 sp` white) / `10 min` (`14 sp` muted)
     - **Row 5 (Optional — Shift Comment, shown at `02:15–02:16`):** Filled circular speech-bubble icon (`#8E8A9C`) | Multi-line white text: `Guest experience until 6pm and then move into reception from 6pm onwards` | Right chevron `>`.
  3. **Inline Action Button** (below last divider, `16 dp` margins; fades in ~0.5s after shift rows render at `02:16`):
     - Full-width secondary button (`#2D2847` fill, `#CCB8FF` bold text, `8 dp` radius, `48 dp` height): `Can't work`.
- **Data Formats:**
  - Full date: `dddd D MMMM YYYY` (`Saturday 26 December 2026`, `Sunday 27 December 2026`).
  - Duration in parentheses: `(7h 30m)` or `(8h)` (omits `0m`).
  - Break duration: `30 min`, `10 min`.

---

### 3.4 Upcoming Shifts
- **Timestamps:** `00:26–00:28`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Upcoming shifts`, right-aligned vertical overflow menu `⋮` (`#CCB8FF`).
  2. **Scrollable Grouped Week Cards** (`#140C2C` canvas, `16 dp` padding, `16 dp` gap):
     - **Card 1:**
       - Header row: `This week` (left, `18 sp` Bold white) | `15 hrs 30 mins` (right, `15 sp` muted).
       - Divider.
       - Shift rows (no dividers between shifts):
         - `Sat 26 Dec, 11:00 am – 7:00 pm` / `7D · DigiPark`
         - `Sun 27 Dec, 12:00 pm – 8:30 pm` / `Guest Experience · DigiPark`
     - **Card 2:**
       - Header row: `Next week` (left) | `21 hrs 40 mins` (right).
       - Divider.
       - Shift rows:
         - `Thu 31 Dec, 9:50 am – 6:30 pm` / `Reception and 7D Cinema · DigiPark`
         - `Fri 1 Jan, 2:00 pm – 8:30 pm` / `Guest Experience · DigiPark`
         - `Sat 2 Jan, 11:00 am – 7:00 pm` / `7D · DigiPark`
- **Data Formats:** Weekly total hours formatted as `{H} hrs {M} mins`.

---

### 3.5 Available Shifts
- **Timestamps:** `00:31–00:34`, `00:37–00:38`, `00:41–00:43`
- **Loading State (`00:31`):** Brief blank card frame / skeleton state while list loads.
- **Loaded Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Available shifts` (no right icons).
  2. **Scrollable Shift Cards** (`#140C2C` canvas, `16 dp` horizontal margin):
     - **Card 1 (Current Week):**
       - Header: `Monday 28 Dec` (`18 sp` Bold white) + divider.
       - Body: `10:30 am – 6:00 pm` (`16 sp` white), `7D · DigiPark` (`14 sp` muted), and outlined status pill `● Requested` (amber dot `#E8C06A`, `1 dp` amber border, dark fill, white text).
     - **Standalone Section Label** (outside cards, `15 sp` muted Medium, left-aligned): `Next week`
     - **Card 2:** `Tuesday 29 Dec` / `10:30 am – 6:00 pm` / `7D · DigiPark` / `● Requested`
     - **Card 3:** `Wednesday 30 Dec` / `10:30 am – 6:00 pm` / `7D · DigiPark` / `● Requested`
     - **Card 4:** `Sunday 3 Jan` / `11:30 am – 7:30 pm` / `Customer Service/guide/ Birthday Party · DigiPark` / `● Requested`
- **Data Formats:** Card date header: `dddd D MMM` (`Monday 28 Dec`).

---

### 3.6 Shift Details — Available / Requested Shift Variant
- **Timestamps:** `00:35–00:36` (Mon 28 Dec), `00:39–00:40` (Tue 29 Dec).
- **Differences from Own Shift Details (Section 3.3):**
  1. **Top App Bar:** `← Shift details` — **no Share icon** on the right.
  2. **Loading State (`00:35`):** Blank `#140C2C` canvas beneath Top App Bar (no skeleton bars observed).
  3. **Detail Rows:** Identical 4-row anatomy (`Monday 28 December 2026` / `10:30 am – 6:00 pm  (7h)`, `DigiPark >`, `7D` / `10:30 am – 6:00 pm`, `Meal Break (unpaid) 30 min`, `Rest Break (paid) 10 min`).
  4. **Pinned Bottom Footer** (anchored above Android gesture bar, unlike inline `Can't work` button):
     - Centered muted caption (`14 sp`): `Pending approval`
     - Full-width secondary button (`#2D2847` fill, `#CCB8FF` text): `Withdraw request`

---

### 3.7 Leave Request (Empty State)
- **Timestamps:** `00:49–00:50`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Leave Request`.
  2. **Centered Empty State Canvas** (`#140C2C`): Vertically and horizontally centered two-line muted text (`15 sp`, `#B4B0B8`):
     > `You haven't requested any leave.`<br>
     > `Tap '+' to do so.`
  3. **Floating Action Button (Bottom-Right):** `56 × 56 dp` circular purple FAB (`#6048C0`) with white `+` icon.

---

### 3.8 Availability
- **Timestamps:** `00:53–00:58`, `01:01–01:02`, `01:17–01:19`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Availability`, right-aligned `+` icon (`#CCB8FF`).
  2. **Scrollable Grouped Cards** (`#140C2C` canvas, `16 dp` margins):
     - **Card 1 — `One off`:**
       - Card Header: `One off` (`18 sp` Bold) + divider.
       - Row: Left column `Mon 04 Jan - Tue 05 Jan` (`16 sp` white) / `All day` (`14 sp` muted); Right-aligned pill `● Unavailable` (violet dot `#9C7BFF`, purple border `#4C3880`, dark purple fill).
     - **Card 2 — `Recurring`:**
       - Card Header: `Recurring` (`18 sp` Bold) + divider.
       - 7 rows (`Monday`, `Tuesday`, `Wednesday`, `Thursday`, `Friday`, `Saturday`, `Sunday`), separated by inset horizontal dividers:
         - Left column: Day name (`16 sp` white) / `All day` (`14 sp` muted) / `Every week` (`14 sp` muted).
         - Right-aligned pill (vertically centered): `● Available` (emerald dot `#2ECC71`, green border `#246440`, dark green fill).
- **Data Formats:** One-off date range uses zero-padded day numbers with hyphen: `ddd DD MMM - ddd DD MMM` (`Mon 04 Jan - Tue 05 Jan`).

---

### 3.9 Add Availability
- **Timestamps:** `00:59–01:01`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Add availability`.
  2. **Scrollable Form Body** (`#140C2C` canvas, `16 dp` horizontal padding):
     - **Segmented Toggle Control:** Full-width rounded container (`#1E1836`, `8 dp` radius, `44 dp` height) split 50/50: `Available` | `Unavailable`. Defaults to **`Unavailable`** active (highlighted with `#2D2847` fill).
     - Divider (`1 dp`, `#2C2645`).
     - **Date Range Rows:**
       - Leading calendar icon (`#8E8A9C`) + `Starts` (`16 sp` white) + right-aligned dark pill/chip (`#1E1836`, `8 dp` radius): `Sat, 26 Dec`.
       - Indented `Ends` (`16 sp` white) + right-aligned chip: `Sat, 26 Dec`.
     - Divider.
     - **All Day Row:** Leading filled clock icon + `All day` + right-aligned Material 3 toggle switch (**ON** by default: `#CCB6FE` track, `#140C2C` thumb).
     - Divider.
     - **Repeat Row:** Leading circular refresh/repeat arrow icon + `Repeat` + right-aligned dropdown trigger `Doesn't repeat ▾` (with `#7C65E8` downward triangle).
     - Divider.
     - **Comment Input:** Full-width multiline rounded box (`#2D2847`, `8 dp` radius, `~64 dp` height) with placeholder `Add comment...` (`#B4B0B8`).
  3. **Pinned Bottom Primary CTA:** Full-width `#6048C0` button (`48 dp` height, `8 dp` radius, white bold text): `Save unavailability`.

---

### 3.10 Edit Availability (+ Dynamic Sub-Controls, Dropdowns & Date Picker Modal)
- **Timestamps:** `01:03–01:16`
- **Differences from Add Availability (Section 3.9):**
  - **Top App Bar:** `← Edit availability`.
  - **Segmented Control:** `Available` is active.
  - **Date Section:** Shows only `Starts` + `Mon, 28 Dec` (`Ends` row is hidden when `Repeat` is active).
  - **Repeat Section (Expanded when recurring):**
    - `Repeat` + dropdown `Every Week ▾`.
    - Indented sub-row: `Repeat on days` (`15 sp` white) / `Weekly on Mon` (`13 sp` muted).
    - Indented sub-row: `End date` (`15 sp` white) + dropdown `Doesn't end ▾`.
  - **Pinned Bottom CTA:** `Save availability` (`#6048C0`).
- **Observed Sub-States & Modals:**
  1. **Repeat Dropdown Popup (`01:06–01:07`):** Right-aligned elevated dark card (`#282240`, `8 dp` radius) anchored below `Repeat`:
     - `Doesn't repeat`
     - `✓ Every Week` (leading checkmark icon)
     - `Every 2 Weeks`
     - `Every 4 Weeks`
     - `Monthly on the 28th`
     - `Monthly on the 4th Monday`
  2. **End Date Dropdown Popup (`01:09`):** Right-aligned elevated dark card anchored below `End date`:
     - `✓ Doesn't end`
     - `Ends on`
  3. **All Day OFF Time Chips (`01:11`):** Toggling `All day` OFF reveals an indented horizontal row directly underneath with two rounded dark chips (`#1E1836`) separated by a hyphen: `[ 7pm ]  -  [ 8pm ]`. Toggling ON collapses them immediately (`01:12`).
  4. **Material 3 Date Picker Modal (`01:14–01:15`):** Centered rounded modal (`#231E3A`, `24 dp` radius) over dimmed scrim:
     - Top label: `Select date` (`13 sp` muted).
     - Large selected date display: `28 Dec 2026` (`28 sp` muted grey `#6E6A7C`).
     - Divider.
     - Month controls: `December 2026 ▾` (left) | `<` and `>` chevrons (right).
     - 7-column calendar (`M T W T F S S`, `1`–`31`):
       - Past dates (`1`–`24`): disabled muted grey (`#6E6A7C`).
       - Today (`25`): `1 dp` `#CCB6FE` outline circle, white text.
       - Selected date (`28`): solid `#6048C0` circle, white text.
       - Future selectable dates (`26, 27, 29, 30, 31`): crisp white text.
     - Footer actions (right-aligned): `Cancel` and `OK` (`#CCB8FF`).

---

### 3.11 Team (Hub: News Feed Carousel + Messages)
- **Timestamps:** `01:24–01:31`, `01:38–01:41`, `01:45–01:51`
- **Loading States:**
  - **Initial Tab Load (`01:24`):** Top bar renders immediately; `News feed` carousel shows grey skeleton cards; `Messages` shows 4 pill filter skeletons + a dark container card (`#1E1836`, `16 dp` radius) with 5 rows of animated **diagonal glossy shimmer** placeholders (circular avatar + 2 text bars + right timestamp bar).
  - **Filter Switch Load (`01:49` on `Groups`):** Messages container card displays the same 5-row diagonal shimmer skeleton before settling into the empty state.
- **Loaded Layout Hierarchy:**
  1. **Sticky Top App Bar** (`#1E1836`): Left: `Team` (24sp Bold) + `DigiPark ▾` subtitle. Right: `+` and `🔍` (`#CCB8FF`).
  2. **News feed Section:**
     - Header row: `News feed` (`18 sp` Bold left) | `See all` (`15 sp` `#CCB8FF` right).
     - **Horizontal Scrollable Carousel** (card width ~`78%` viewport so the next card peeks from the right edge; `12 dp` gap):
       - Card anatomy (`#1E1836`, `16 dp` radius, `16 dp` padding):
         - Top: `36 dp` circular avatar (e.g., purple `E`) + 2-line truncated post snippet (`Hi team,\n...`).
         - Bottom: 3 compact dark-pill counters (`#140C2C`, `8 dp` radius):
           - `[ 😀 0 ]` or `[ 👍 1 ]` (emoji reaction icon + count)
           - `[ 💬 0 ]` (comment icon + count)
           - `[ 🖼️ 0 ]` or `[ 🖼️ 1 ]` (image attachment icon + count)
       - Observed cards: Card 1 (`E` / `Hi team, ...` / `0, 0, 0`), Card 2 (`E` / `Hi Team, ...` / `👍 1, 0, 1`), Card 3 (`Dear Team, We would like to advise all c...` / `👍 1, 0, 0`).
  3. **Messages Section:**
     - Header: `Messages` (`18 sp` Bold).
     - **Horizontal Scrollable Filter Chips** (pill-shaped, `36 dp` height, `8 dp` gap):
       - `All` (default selected: `#2E2552` fill, `1.5 dp` `#CCB8FF` border, white text)
       - `Unread`
       - `DM`
       - `Groups`
       - `Arch` `[UNCLEAR: right-most chip is clipped by the screen edge and never scrolled into view; likely "Archived"]`
     - **Conversation List** (inside single dark `#1E1836` rounded card container or dark list rows with inset dividers):
       - Row anatomy: `44 dp` circular avatar | Name (`16 sp` SemiBold white) + 1-line truncated preview (`14 sp` muted) | Top-right date (`12–13 sp` muted, `DD/MM/YY`, with optional leading `✓` sent indicator).
       - Observed items under `All`:
         1. White circle `D` | `DigiPark` | `Nycie Gracia Dushime has joined th...` | `11/12/26`
         2. White circle `J` | `Jing` | `Hi Ryan, great to hear from you. I'd ...` | `22/09/26`
         3. Blue-indigo circle `M` | `Mark` | `You: Hey Mark I closed just no...` | `✓ 19/09/26`
         4. White circle `V` | `Vincent` | `👍👍` | `23/07/26`
         5. Cream circle `RP` | `Rianna Pereira` | `Heyy Ryan!! It's my cousins bday on...` | `11/04/26`
         6. Default grey user-silhouette avatar | `Shahab-Uddin Khan` | `7 hours` | `06/01/26`
     - **Empty Filter State (`Unread` at `01:47`, `Groups` at `01:50`):** Centered vertical stack inside Messages area: muted chat-bubble icon (`32 dp`) + `No conversations` (`15 sp` muted).
  4. **Floating Bottom Navigation Bar** (`Team` active).

---

### 3.12 News Feed (Full Screen)
- **Timestamps:** `01:32–01:37`
- **Loading State (`01:32` initial):** Centered `#FF685C` coral-red circular arc spinner on `#140C2C` canvas; purple `+` FAB already visible at bottom-right.
- **Loaded Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `News Feed` (`20 sp` Bold) stacked above `DigiPark ▾` (`14 sp` muted).
  2. **Vertically Scrollable Feed Cards** (`#1E1836`, `16 dp` radius, `16 dp` margins, `12 dp` gap):
     - **Post Header:** `40 dp` circular avatar + Author Name (`16 sp` Bold white) stacked above `{D MMM YYYY, h:mm am/pm} · DigiPark` (`13 sp` muted).
     - **Post Body:** Full multi-paragraph white text (`15 sp`, emojis supported). Optional rounded rectangular photo attachment below text (observed on Post 2: dark interior/exhibit image `[UNCLEAR: dark photo content is low-contrast/out-of-focus]`).
     - **Post Footer:** Left: smiley-plus (add reaction) outline icon + speech-bubble (comment) outline icon (`#8E8A9C`). Right (when reactions exist): `👍 1` reaction counter pill/label.
     - Observed posts:
       1. `Elizabeth Petrova` (`5 Dec 2026, 12:39 pm · DigiPark`) — Team night invitation.
       2. `Elizabeth Petrova` (`11 Sept 2026, 3:00 pm · DigiPark`) — Jurassic campaign / T-Rex skeleton update + image attachment + `👍 1`.
       3. `Meng Xue` (`MX` white avatar, `24 July 2026, 3:03 pm · DigiPark`) — Casual employee pay rates (`$33.05`, `$46.27`, `$72.71`) + `👍 1`.
       4. `DigiPark` (`D` white avatar, `29 Apr 2026, 12:15 pm · DigiPark`) — `📢 Staff Notice – DigiPark x SkyFeast Bundle`.
  3. **Floating Action Button (Bottom-Right):** `56 × 56 dp` circular `#6048C0` FAB with white `+` icon.

---

### 3.13 Channel / Group Chat (`DigiPark`)
- **Timestamps:** `01:42–01:44`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836` with bottom `1 dp` border): `←` back arrow | `DigiPark` (`18 sp` Bold) stacked above `28 team members` (`13 sp` muted) | Right: `36 dp` white circular avatar with dark `D`.
  2. **Scrollable Message Timeline** (`#140C2C` canvas):
     - **Date Separator Pill:** Centered pill (`#625E70` fill, `#1E1836` bold text): `05/12/26`.
     - **System Event Text:** Centered `13 sp` muted text: `Aneeza Jhulia Sanchez Gutierrez has joined the channel`.
     - **Received Message Group:**
       - Floating reaction emoji `👍` positioned directly above top-left of the message bubble.
       - Small `28 dp` purple circular avatar `E` aligned to bottom-left outside the bubble.
       - **Message Bubble:** Transparent/`#140C2C` fill with `1 dp` `#3C3654` outline border, `16 dp` radius (`16 dp` internal padding):
         - Sender name: `Elizabeth Petrova` (`14 sp` Bold white).
         - Multi-paragraph body text (`15 sp` white).
         - Bottom-right timestamp inside bubble: `12:42 pm` (`12 sp` muted).
     - **Date Separator Pill:** `11/12/26`.
     - **Unread Divider Banner:** Full-width `#625E70` horizontal band (`~24 dp` height) with centered `#1E1836` label `Unread Messages`.
     - **System Event Text:** `Nycie Gracia Dushime has joined the channel`.
  3. **Sticky Bottom Composer Bar** (`#140C2C`, `12 dp` padding):
     - Left: Plain `+` icon (`24 dp`, `#8E8A9C`).
     - Right (flex-grow): Pill text input (`999 dp` radius, `1 dp` `#3C3654` border, `#140C2C` fill, `44 dp` height) containing placeholder `Send a message` (left, `#B4B0B8`) and a filled microphone icon (`🎤`, `#8E8A9C`) on the right inside the pill.

---

### 3.14 Schedule — Day List View (+ Empty State & Inline Month Calendar)
- **Timestamps:** `01:52–02:02`, `02:06–02:07`, `02:10–02:14`, `02:17`, `02:41–02:47`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`):
     - Left: `☰` hamburger icon + `DigiPark` (`20 sp` SemiBold) + `⌄` downward chevron.
     - Right: `[25]` jump-to-today calendar-square icon + View Mode toggle icon (2-column grid icon, `#CCB8FF`).
  2. **Sticky Date Stepper Bar** (`#1E1836`):
     - Centered row: `<` chevron | `Fri, 25 Dec` (`15 sp` SemiBold white) | `>` chevron.
     - Centered short white/grey horizontal pill handle directly beneath the date (`~24 × 3 dp`) indicating tap/drag to expand month calendar.
  3. **Inline Expandable Month Calendar (`02:44–02:45`):**
     - Expands smoothly between Top App Bar and Date Stepper when tapping the date header.
     - 7-column grid (`M T W T F S S`), 5 weeks visible: Today (`25`) has light lavender filled circle with dark text; Selected date (`28`) has dark purple-indigo filled circle (`#42346E`) with white text.
  4. **Main Content Area (`#140C2C`):**
     - **Empty State (`Fri, 25 Dec` at `01:53–01:54`):** Vertically centered text: `There aren't any shifts at DigiPark on Friday, December 25, 2026.` (`15 sp` white/muted, centered) + tappable `Refresh` link (`15 sp` `#CCB8FF`) below.
     - **Populated State (`Sat, 26 Dec`, `Sun, 27 Dec`, `Mon, 28 Dec`):**
       - Full-width Area Group Header bands (`#221C3A`, `~36 dp` height, `13–14 sp` muted Medium left-aligned text): e.g., `7D`, `Manager/Supervisor`, `Reception and 7D Cinema`, `Guest Experience`, `Customer Service/guide/ Birthday Party`.
       - Employee Shift Rows (`~68 dp` height, no card borders):
         - Left: `40 dp` circular avatar (photo, colored initials circle `E`/`M`/`R`/`AG`/`G`/`S`/`Z`/`RP`, or bright pink `#E85D9C` circle with white person silhouette for `Open Shift`).
         - Center: Employee Name or `Open Shift` (`16 sp` SemiBold white) stacked above `{start} - {end} at {Area}` (`14 sp` muted, hyphen `-` with spaces).
         - Right: Muted chevron `>`.
  5. **Floating Bottom Navigation Bar** (`Schedule` active).

---

### 3.15 Shift Details — Coworker Shift Variant (Read-Only)
- **Timestamps:** `02:08–02:09` (tapping `Raksha` from Schedule Day List).
- **Differences from Own Shift Details (Section 3.3):**
  1. **Top App Bar:** `← Shift details` — **no Share icon**.
  2. **Extra Top Row (Employee Identity):** `32 dp` circular muted-grey avatar (`R`) + `Raksha` (`16 sp` white), followed by a `1 dp` divider above the Date row.
  3. **Detail Rows:** `Saturday 26 December 2026` / `9:50 am – 6:30 pm  (8h 10m)`, `DigiPark >`, `Reception and 7D Cinema` / `9:50 am – 6:30 pm`, `Meal Break (unpaid) 30 min`, `Rest Break (paid) 10 min`.
  4. **No Action Button:** Read-only (`Can't work` button is omitted).

---

### 3.16 Schedule — Week Grid / Matrix View (+ Inline Month Calendar)
- **Timestamps:** `02:18–02:40`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `☰`, `DigiPark`, `⌄`, `[25]`, and right-most icon switched to **boxed bullet-list icon** (`#CCB8FF`).
  2. **Sticky 7-Column Week Header Strip** (`#1E1836`):
     - Equal 7-column split (`MON` through `SUN`), each cell stacked vertically: uppercase 3-letter day (`10 sp` muted) / 2-digit date (`15 sp` Bold white) / uppercase 3-letter month (`10 sp` muted).
     - Active/selected day column (`THU 24 DEC`, then `THU 31 DEC` / `MON 28 DEC`) has a centered `3 dp` light-grey underline bar at the bottom edge.
  3. **Inline Expandable Month Calendar (`02:27–02:33`):**
     - Expands smoothly between Top App Bar and Week Header Strip when pulling/tapping the Week Header Strip; tapping a date (`31`, `28`) shifts the 7-column grid to that date's week.
  4. **Vertically Scrollable Matrix Canvas** (`#0C0A12` near-black background with `1 dp` `#2C2A34` vertical column lines):
     - **Floating Area Band Pill Headers:** Centered pill (`#282240` fill, `999 dp` radius, white text): `{Area Name}  -  DigiPark` (truncates long names with `...`, e.g., `Customer Service/guide/ Birt... - DigiPark`).
     - **Shift Blocks** (positioned in their day column, `4–6 dp` radius, `#0C4016` dark green fill, compact internal padding):
       - **Standard Published Shift:** Start time (`11:00a` — clipped at column width if needed), End time (`7:00pm`), Employee first name (`Ryan`, `Suhain\na`, `Vincent`).
       - **Pending Timesheet Block (`02:21–02:24` on Mon 21 & Thu 24):** Same green card with bottom-anchored grey pill `PENDING` (`#6E6A7C` fill, white uppercase text).
       - **Open Shift Block (`02:31–02:38` on Mon 28–Wed 30, Sun 3):** Green card showing start/end time, small green-tinted person icon + slot count (`👤 1`, `👤 4`), and bottom-anchored bright magenta pill `OPEN` (`#BA4892` fill, white uppercase text).
  5. **Floating Bottom Navigation Bar** (`Schedule` active).

---

### 3.17 Timesheets
- **Timestamps:** `02:48–02:54`, `02:59–03:00`
- **Loading State (`02:48`):** Top bar visible (`Timesheets` + `+`), centered `#FF685C` coral-red circular arc spinner on `#140C2C` canvas.
- **Loaded Layout Hierarchy:**
  1. **Sticky Top App Bar** (`#1E1836`): `Timesheets` (`24 sp` Bold) + right-aligned `+` icon (`#CCB8FF`).
  2. **Scrollable Weekly Grouped Cards** (`#140C2C` canvas, `16 dp` margins, `16 dp` card radius, `#1E1836` fill):
     - **Card Header:** Pay/week range (`21 - 27 Dec 2026`, `16 sp` Bold white, left) | Total duration (`16h 6m`, `5h`, `7h 41m`, `14 sp` muted, right).
     - **Timesheet Entries** (separated by `1 dp` `#2C2645` inset dividers):
       - Line 1: `Thu, Dec 24` (`15 sp` Bold white).
       - Line 2: `9:48am – 7:14pm · 39m break` (`15 sp` white; compact meridiem with no space before `am`/`pm`, en-dash, middot + break minutes).
       - Line 3: `Reception and 7D Cinema, DigiPark` (`14 sp` muted; comma-separated Area and Location).
       - Line 4: Status pill:
         - `● Pending` (amber dot & `1 dp` border `#E8C06A`, dark fill)
         - `● Approved` (emerald dot & `1 dp` border `#289460`, dark green fill)
  3. **Floating Bottom Navigation Bar** (`Timesheets` active).

---

### 3.18 New Timesheet
- **Timestamps:** `02:55–02:58`
- **Opening & Progressive Hydration Behavior (`02:54.5–02:56.0`):**
  1. Slides in from right with a brief centered modal progress dialog (`Please wait...` on grey `#3A3A3A`-ish box) while fetching default shift/area metadata.
  2. Progressively hydrates form fields over ~0.75s: first `Add area` + `Date`, then default `Manager/Supervisor / DigiPark`, then `Comments`, then `Start` / `Finish`, then `Breaks Taken` + `Total time`.
- **Populated Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `New Timesheet`, right-aligned `✓` checkmark save icon (`#CCB8FF`).
  2. **Form Sections** (`#140C2C` canvas, `1 dp` horizontal dividers):
     - **Selected Area Block** (`#1E1836` container): Map-pin icon | `Manager/Supervisor` (`16 sp` Bold white) / `DigiPark` (`14 sp` muted) | right chevron `>`.
     - **Add Area Action Row:** Indented lavender link text (`#CCB8FF`, `15 sp`): `Add area`.
     - **Date Row:** Calendar-`1` icon | `Date` (`12 sp` muted label) / `Fri, Dec 25, 2026` (`15 sp` white).
     - **Start / Finish Two-Column Row** (indented, split 50/50 with `1 dp` vertical divider):
       - Left: `Start` (`12 sp` muted) / `9:00 am` (`15 sp` white)
       - Right: `Finish` (`12 sp` muted) / `5:00 pm` (`15 sp` white)
     - **Breaks Taken Row** (indented, tappable with right chevron `>`):
       - `Breaks Taken` (`12 sp` muted)
       - `0 Rest Break (tot. 0 min.)` (`15 sp` white)
       - `1 Meal Break (tot. 30 min.)` (`15 sp` white)
     - **Total Time Row** (indented): `Total time` (`12 sp` muted) / `7 hrs 30 mins` (`15 sp` white).
     - **Comments Row:** Leading comment-box icon | `Comments` (`12 sp` muted) / `Add a comment...` (`15 sp` muted placeholder).

---

### 3.19 Account / Business Switcher Menu (Full-Screen Drawer)
- **Timestamps:** `03:03–03:04`, `03:14–03:15`
- **Layout Hierarchy (`#140C2C` full-screen overlay):**
  1. **Top-Right Close Button:** White `✕` icon (`24 dp`).
  2. **User Profile Block** (tappable → opens `Edit Profile`):
     - `56 dp` circular profile photo avatar.
     - `RYAN` (`16 sp` Bold white).
     - `junrong.liang.nz@gmail.com ▾` (`14 sp` white/muted with tiny downward triangle).
  3. **Divider** (`1 dp`).
  4. **`BUSINESSES` Section** (`12 sp` uppercase muted micro-header):
     - Selected business pill (`#241F3D` fill, `12 dp` horizontal margins, full pill/rounded-xl corners): `28 dp` lavender circle with dark storefront icon + `DigiPark` (`15 sp` white).
  5. **`OPTIONS` Section** (`12 sp` uppercase muted micro-header):
     - Sliders icon + `Preferences`
     - Gift box icon + `Refer and earn $100`
     - Door-exit icon + `Logout`

---

### 3.20 Preferences
- **Timestamps:** `03:05–03:11`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Preferences`.
  2. **Scrollable Settings List** (`#140C2C` canvas, `16 dp` padding, `1 dp` section dividers):
     - **`THEME` Section:**
       - `Override theme` + description `When on, the app will not use the system wide theme settings` | Toggle Switch (OFF).
       - `Dark theme` | Toggle Switch (Disabled OFF, `#2A2346`).
     - **`TIME` Section:**
       - `Show my shifts in the device's time zone` + description `When on, your shifts will display in the device's time zone. When off, shifts will show in the time zone of the shift's location. Learn more.` (`Learn more.` tinted `#A78BFA`) | Toggle Switch (ON).
     - **`FESTIVE` Section:**
       - `❄️ Snow` | Toggle Switch (OFF → toggled ON at `03:09`).
       - `💡 Lights` | Toggle Switch (OFF → toggled ON at `03:10`).

---

### 3.21 Home — Festive Mode Variant (`Snow` + `Lights` ON)
- **Timestamps:** `03:12–03:13`, `03:26–03:27`
- **Visual Changes Over Standard Home (Section 3.1):**
  1. **Fairy Lights Decoration:** Animated string of multicolored glowing bulbs (red, blue, green, yellow, pink, purple) with soft radial glow draped across the top border of the Clock-In Hero Card.
  2. **Snowflakes Overlay:** Subtle semi-transparent white snowflakes and dots drifting across the background canvas and card edges.
  3. **Festive Card Icon Badges:**
     - `Shifts`: Dark green rounded square (`#103828`) with mint-white **Christmas tree** icon.
     - `Pay`: Dark red rounded square (`#6B1624`) with white **gift box** icon.
     - `Time off`: Dark red rounded square (`#6B1624`) with white festive character icon `[UNCLEAR: small white icon resembles a holiday snowman/Santa silhouette]`.

---

### 3.22 Edit Profile (+ Save Confirmation Dialog)
- **Timestamps:** `03:16–03:25`
- **Layout Hierarchy:**
  1. **Top App Bar** (`#1E1836`): `←` back arrow, `Edit Profile`, right-aligned `✓` checkmark icon (`#CCB8FF`).
  2. **Profile Avatar Header** (`#140C2C`):
     - Centered `72 dp` circular photo avatar with overlapping `26 dp` white circle camera badge at bottom-right.
     - Centered bold name below: `RYAN` (`20 sp` Bold).
  3. **Scrollable Underlined Form Sections** (separated by full-width `#241E3E` section bands with `15 sp` muted titles):
     - **`General`:** *(Exact placeholders confirmed from `03:16` pre-hydration slide-in frame)*
       - Person icon + underlined input (`Preferred name`) → value: `RYAN`
       - Indented underlined input (`First name`) → value: `JUN RONG`
       - Indented underlined input (`Last name`) → value: `LIANG`
       - Indented tappable row with right chevron `>`: `Preferred Pronouns`
       - Envelope icon + underlined input (`Email`) → value: `junrong.liang.nz@gmail.com`
       - Mobile phone icon + underlined input → placeholder: `Mobile`
       - Birthday cake icon + underlined input → placeholder: `Date of Birth`
     - **`Kiosk Pin`:**
       - Tablet/phone icon + underlined input → value: `0453`
     - **`Emergency Contact`:**
       - Person icon + underlined input → placeholder: `Contact Name`
       - Phone handset icon + underlined input (visible on scroll at `03:18`) → placeholder: `Phone`
- **Confirmation Alert Dialog (`03:21–03:22`, triggered by tapping `✓`):**
  - Centered elevated dark modal (`#231E3A`, `12 dp` radius) over dimmed scrim:
    - Title: `Edit Profile` (`18 sp` SemiBold white).
    - Body: `Your changes will apply to all businesses you're connected to.` (`14 sp` muted).
    - Bottom-right uppercase text buttons: `CANCEL` (`#B4B0B8`) | `SAVE CHANGES` (`#6C5CE7` / `#8A76E8`).

---

## 4. Interactions, Transitions & UX Flows

### 4.1 Chronological Interaction Log

| Timestamp | Action / Gesture | From → To | Visual Feedback & Transition |
| :--- | :--- | :--- | :--- |
| `00:01–00:13` | Vertical scroll down & back up | `Home` | Cards scroll smoothly underneath the persistent floating bottom nav pill; live clock ticks `6:40 pm` → `6:41 pm` at `00:10`. |
| `00:14` | Tap `Start unscheduled shift` | `Home` → `Select area` | Horizontal slide-in from right; bottom nav hides. |
| `00:16–00:17` | Tap `←` back arrow | `Select area` → `Home` | Circular lavender ripple around `←` (`00:17`), slides out right. |
| `00:18–00:19` | Tap `Sat 26 Dec` shift row | `Home` → `Shift details` | Slides in from right; displays 4-row grey skeleton placeholder (`00:20`), then hydrates full shift + Share icon (`00:21`). |
| `00:22–00:23` | Tap `←` back arrow | `Shift details` → `Home` | Slides out right. |
| `00:25–00:26` | Tap `All upcoming Shifts (5)` | `Home` → `Upcoming shifts` | Slides in from right. |
| `00:28–00:29` | Tap `←` back arrow | `Upcoming shifts` → `Home` | Slides out right. |
| `00:30–00:32` | Tap `Available Shifts` | `Home` → `Available shifts` | Slides in from right; brief empty/skeleton card frame (`00:31`), then hydrates 4 `Requested` cards (`00:32`). |
| `00:34–00:36` | Tap `Monday 28 Dec` card | `Available shifts` → `Shift details` | Brief blank loading canvas (`00:35`), then hydrates details + pinned `Pending approval` / `Withdraw request` footer (`00:36`). |
| `00:37–00:41` | Back, tap `Tuesday 29 Dec`, back | `Available shifts` ↔ `Shift details` | Same push/pop flow. |
| `00:43–00:44` | Minor scroll, then back | `Available shifts` → `Home` | Slides out right. |
| `00:45–00:48` | Scroll down Home, tap `Leave` | `Home` → `Leave Request` | Slides in to empty state with purple `+` FAB. |
| `00:50–00:52` | Back to Home, tap `Availability` | `Home` → `Availability` | Slides in to `One off` + `Recurring` cards. |
| `00:58–00:59` | Tap top-right `+` | `Availability` → `Add availability` | Circular ripple on `+`; opens form defaulting to `Unavailable` + `All day` ON. |
| `01:01` | Back navigation | `Add availability` → `Availability` | Crossfade/fade-out transition (unlike standard horizontal push). |
| `01:02–01:03` | Tap `Monday` recurring row | `Availability` → `Edit availability` | Opens populated form (`Available`, `Every Week`). |
| `01:06–01:08` | Tap `Every Week ▾`, dismiss | `Edit availability` ↔ Repeat Popup | Elevated dropdown menu anchors below row; dismissed without changing selection. |
| `01:09–01:10` | Tap `Doesn't end ▾`, dismiss | `Edit availability` ↔ End Date Popup | Elevated 2-item dropdown anchors below `End date`; dismissed. |
| `01:11–01:12` | Toggle `All day` OFF, then ON | `Edit availability` | Switch thumb slides left/right; `[7pm] - [8pm]` chips expand inline when OFF and collapse when ON. |
| `01:13–01:16` | Tap `Mon, 28 Dec`, dismiss | `Edit availability` ↔ Date Picker | Material 3 modal dialog fades/scales in over dimmed scrim; dismissed back to form. |
| `01:17–01:20` | Back, scroll `Recurring` to Sun, swipe/back | `Availability` → `Home` | Scrolls through Mon–Sun; slides right revealing `Home` (`01:20`). |
| `01:21–01:24` | Scroll Home to `Tasks`, tap `Team` tab | `Home` → `Team` | Instant tab switch; renders diagonal shimmer skeleton (`01:24`) → hydrates carousel + 6 chats (`01:25`). |
| `01:26–01:31` | Horizontal swipe left & right on News feed | `Team` | Carousel smoothly pans across 3 preview cards and returns to Card 1. |
| `01:31–01:38` | Tap `See all`, scroll feed, back | `Team` ↔ `News Feed` | Shows `#FF685C` arc spinner (`01:32`), loads 4 full posts; user scrolls down & back up, then pops back. |
| `01:41–01:45` | Tap `DigiPark` conversation, back | `Team` ↔ `DigiPark` chat | Pushes group chat timeline (`01:42`); pops back to `Team`. |
| `01:47–01:51` | Tap filter chips: `Unread` → `DM` → `Groups` → `All` | `Team` | Active chip border/fill updates immediately; `Unread` shows empty state; `DM` hides group chat; `Groups` shows shimmer skeleton (`01:49`) then empty state (`01:50`); `All` restores all 6 rows. |
| `01:52–01:56` | Tap `Schedule` tab, tap `>` next day | `Team` → `Schedule` (Fri 25 → Sat 26) | Tab switches to Day List empty state for `Fri, 25 Dec`; tapping `>` updates date header immediately, shows empty message briefly (`01:55`), then loads Sat 26 shifts (`01:56`). |
| `01:57–02:06` | Scroll Sat 26, tap `Ryan`, back | `Schedule` ↔ `Shift details` (Own) | Skeleton (`02:03`) → full details + `Can't work` (`02:04`). |
| `02:07–02:10` | Tap `Raksha`, back | `Schedule` ↔ `Shift details` (Coworker) | Loads read-only view with `Raksha` avatar header and no Share / `Can't work`. |
| `02:12–02:17` | Tap `>` to Sun 27, tap `Ryan`, back | `Schedule` ↔ `Shift details` (Comment) | Displays shift note row (`Guest experience until 6pm...`); `Can't work` appears ~0.5s after details (`02:16`). |
| `02:18–02:25` | Tap top-right View Toggle, scroll vertically | `Schedule` Day List → Week Grid | Switches to 7-column dark matrix (`MON 21`–`SUN 27 DEC`); scrolls down through all 6 Area bands. |
| `02:26–02:34` | Pull/tap Week Header, tap `31`, tap `28`, collapse | `Schedule` Week Grid ↔ Month Calendar | Inline month calendar expands (`02:27`); tapping `31` (`02:30`) shifts week grid to `28 DEC – 03 JAN`; tapping `28` (`02:32`) highlights Mon 28; collapses (`02:34`). |
| `02:34–02:40` | Scroll vertically up through `28 Dec – 3 Jan` grid | `Schedule` Week Grid | Shows `OPEN` magenta badges and `Ryan`/`Suhaina` shifts. |
| `02:41–02:47` | Tap View Toggle → expand Month Calendar → collapse | `Schedule` Week Grid → Day List (`Mon, 28 Dec`) | Restores Day List showing `Open Shift` pink row; tapping `< Mon, 28 Dec >` expands/collapses the same inline month calendar (`02:44–02:45`). |
| `02:48–02:54` | Tap `Timesheets` tab, scroll down & up | `Schedule` → `Timesheets` | Shows centered `#FF685C` spinner (`02:48`), hydrates weekly grouped `Pending`/`Approved` cards (`02:49`), scrolls to Oct/Nov and back up. |
| `02:54–02:59` | Tap `+`, wait, back | `Timesheets` ↔ `New Timesheet` | Slides in from right with brief `Please wait...` dialog (`02:55`), progressively populates default area/times/breaks (`02:56`), pops back (`02:59`). |
| `03:00–03:02` | Tap `Home` tab | `Timesheets` → `Home` | Renders Clock-In + Pay + Time off first (`03:01`), then async inserts `Shifts` card (`03:02`). |
| `03:03–03:05` | Tap top-right avatar → tap `Preferences` | `Home` → Account Menu → `Preferences` | Full-screen menu opens (`03:03`); tapping `Preferences` closes menu and slides `Preferences` in from right (`03:05`). |
| `03:09–03:12` | Toggle `Snow` ON, `Lights` ON, tap `←` | `Preferences` → `Home` (Festive) | Switches animate ON (`#CCB6FE` track); circular ripple on `←` (`03:12`); Home displays fairy lights, falling snow, and festive card badges. |
| `03:14–03:16` | Tap avatar → tap `RYAN` profile header | `Home` → Account Menu → `Edit Profile` | Account Menu slides out left while `Edit Profile` slides in from right, hydrating values over field placeholders (`03:16`). |
| `03:18–03:20` | Small scroll down & up | `Edit Profile` | Reveals `Phone` under `Emergency Contact`. |
| `03:21–03:23` | Tap `✓`, then tap `CANCEL` | `Edit Profile` ↔ Alert Dialog | Displays confirmation dialog (`03:21`); `CANCEL` dismisses dialog without leaving screen (`03:23`). |
| `03:26–03:27` | Tap `←` back arrow | `Edit Profile` → `Home` (Festive) | Slides out right back to Festive Home. |

### 4.2 Transition & Feedback Patterns Summary
- **Screen Push / Pop:** Standard Android horizontal slide-from-right on push and slide-to-right on pop (observed on `Select area`, `Shift details`, `Preferences`, `New Timesheet`, `Edit Profile`, `Availability`). Exception: `Add availability` dismisses via **crossfade** (`01:01`).
- **Account Menu Overlay:** Slides in/out horizontally from the left edge (`03:16`).
- **Tab Switches:** Instant swap of main viewport while keeping the floating bottom navigation pill anchored.
- **Touch Feedback:** Material circular ripple (`~44 dp` lavender-tinted translucent circle) clearly visible on icon buttons (`←` at `00:17`, `03:12`; `+` at `00:58`).
- **Loading Patterns (5 distinct patterns observed):**
  1. **Coral-Red Arc Spinner (`#FF685C`):** Full-screen centered indeterminate arc (`Timesheets`, `News Feed`).
  2. **Diagonal Glossy Shimmer Skeleton:** Inside card containers (`Team` Messages initial load & `Groups` filter load).
  3. **Static Grey Bar Skeleton:** Structured icon + grey pill rows (`Shift details` own shift).
  4. **Modal Progress Box (`Please wait...`):** Brief grey system/app dialog during `New Timesheet` initialization.
  5. **Progressive Hydration / Async Card Insertion:** `Home` dynamically inserts `Shifts` card above `Pay`; `New Timesheet` progressively reveals sections; `Edit Profile` hydrates values over empty placeholders.

---

## 5. Reusable Component Catalog

| Component | Anatomy & Specs | Variants / States | Where Used |
| :--- | :--- | :--- | :--- |
| **Floating Bottom Navigation Pill** | Pill container (`999 dp` radius, `~64 dp` height, `surface.navPill` fill `#150D2C` dark / `#FFFFFF` light + shadow, `1 dp` `border.navPill`, `20 dp` side margins). 4 equal columns: `22 dp` icon + `11 sp` label. | Active (`#CCB8FF` dark / `#381CB0` light filled icon + label) vs. Inactive (`icon.muted` / `text.muted`). Content scrolls underneath. | `Home`, `Team`, `Schedule`, `Timesheets` |
| **Top App Bar** | Full-width `surface.header` (`#1E1836` dark / `#F4F2F8` light + `1 dp` `#DEDDE2` divider on Team/Schedule/Timesheets), `56 dp` height, `16 dp` horizontal padding. | 1) Root (`Title` + optional `Location ▾` + right avatar/actions)<br>2) Schedule (`☰` + `Location ⌄` + `[Today]` + `ViewToggle`)<br>3) Sub-Screen (`←` + `Title` + optional subtitle + optional right icon) | Global |
| **Sectioned Content Card** | Full-width `surface.card` (`#1E1836` dark / `#FFFFFF` light + subtle shadow), `16 dp` radius, `16–20 dp` internal padding. Header row + `1 dp` `border.divider` + stacked content rows. | With icon badge (`Home`), with right total hours (`Upcoming shifts`, `Timesheets`), with date header (`Available shifts`), with section title (`Availability`). | `Home`, `Upcoming shifts`, `Available shifts`, `Availability`, `Timesheets`, `News Feed` |
| **Category Icon Badge** | `36 × 36 dp`, `8 dp` radius, centered `20 dp` vector icon. | Dark Normal: Shifts (`#0E3B25`), Pay & Time off (`#083450`), Tasks (`#4A1432`) with white icons.<br>Festive: Shifts Christmas tree (`#103828`/`#C0E8D4` dark; `#E4F0EA`/`#186848` light), Pay & Time off (`#6B1624` dark). | `Home` |
| **Status Pill Badge** | Inline pill (`999 dp` radius, `24–28 dp` height, `10 dp` h-padding, `1 dp` colored stroke, tinted fill, `6–8 dp` leading dot + `12–13 sp` `text.primary`). | `● Requested` / `● Pending` (`#E8C06A` dark; `#C2A442` dot / `#D4CCA0` border / `#FEF8EC` fill light), `● Approved` (`#289460`), `● Available` (`#2ECC71`/`#246440`), `● Unavailable` (`#9C7BFF`/`#4C3880`). | `Available shifts`, `Availability`, `Timesheets` |
| **Micro Grid Status Tag** | Compact pill (`4 dp` radius, `16–18 dp` height, bold `9–10 sp` uppercase white text). | `OPEN` (`#BA4892`), `PENDING` (`#6E6A7C`). | `Schedule` Week Grid |
| **Full-Width Action Button** | `48 dp` height, `8–10 dp` radius, centered `15 sp` SemiBold text. | 1) Primary Purple (`#6048C0` fill, `#FFFFFF` text)<br>2) Secondary Dark (`#2D2847` fill, `#CCB8FF` text)<br>3) Unscheduled Green (`#183C30` fill / `#48DA62` text dark; `#D8ECDC` fill / `#005A1E` text light) | `Home`, `Shift details`, `Add/Edit availability` |
| **Circular FAB** | `56 × 56 dp` circle, `#6048C0` fill, centered `24 dp` white `+` icon, subtle elevation. | Anchored bottom-right (`16 dp` inset). | `Leave Request`, `News Feed` |
| **User / Entity Avatar** | Circular (`28 dp` chat, `32–36 dp` headers, `40–44 dp` lists, `56–72 dp` profile). | Photo crop; Colored circle + 1–2 letter initials *(pastel cream/blush fills in Light Mode for `D`, `J`, `V`, `RP` vs white circles in Dark Mode)*; Default grey silhouette; Open Shift bright pink (`#E85D9C`) + white person icon; Profile photo with overlapping white camera badge. | `Home`, `Team`, `News Feed`, `Chat`, `Schedule`, `Account Menu`, `Edit Profile` |
| **Material 3 Toggle Switch** | Pill track (`52 × 32 dp`) + circular thumb (`22–24 dp`). | ON (`#CCB6FE` track, `#140C2C` thumb right); OFF (`#7A7782` outline/track, dark thumb left); Disabled OFF (`#2A2346` translucent). | `Add/Edit availability`, `Preferences` |
| **Segmented Control** | `44 dp` height container (`#1E1836`, `8 dp` radius, `2 dp` inner padding) with equal-width segments. | Active segment `#2D2847` (`6 dp` radius, white text); Inactive transparent. | `Add/Edit availability` |
| **Horizontal Filter Chip** | Pill (`999 dp` radius, `36 dp` height, `16 dp` h-padding, `14 sp` text). | Selected (`#2E2552` fill / `#CCB8FF` border dark; `#ECE4FF` fill / `#4B4074` border light); Unselected (transparent / `#3C3654` border dark; `#FFFFFF` fill / `#DEDDE2` border light). | `Team` Messages |
| **Inline Expandable Month Calendar** | Full-width 7-column calendar (`M T W T F S S`, 5 rows) embedded directly beneath Top App Bar on `#1E1836` surface. | Collapsed (hidden behind date stepper / week header) ↔ Expanded (smooth vertical reveal). Distinguishes Today (light lavender circle) vs. Selected date (dark purple circle). | `Schedule` (both Day List & Week Grid) |
| **Elevated Dropdown Popup** | Anchored `#282240` card (`8 dp` radius, elevation shadow) with `48 dp` single-line option rows and leading `✓` for active selection. | Single-select list. | `Edit availability` (`Repeat`, `End date`) |
| **Modal Dialogs** | Centered `#231E3A` card over `rgba(0,0,0,0.55)` scrim with bottom-right text action buttons. | 1) Material 3 Date Picker (`24 dp` radius, `Cancel`/`OK`)<br>2) Confirmation Alert (`12 dp` radius, `CANCEL`/`SAVE CHANGES`) | `Edit availability`, `Edit Profile` |
