# Linqly Bootstrap migration plan

**Status — Bootstrap migration complete through Phase 9.** No application-authored stylesheets remain. See the handoff for verification limits.

**Goal —** Use the installed Bootstrap 5.3.8 distribution for the React application's UI and remove all Linqly-authored stylesheets. Keep the monochrome identity, responsive layouts, light and dark modes, accessibility, and product behavior.

## How to use this plan

1. Read the latest user request and check the live working tree. This document describes future work. Saving or reviewing it does not authorize implementation, commits, or publishing.
2. When assigned migration work, read the tracker and handoff below. Start with the first unfinished item in scope. Check paths against the current checkout because the file-structure refactor is in progress.
3. Work in small, reviewable changes. Keep a separate change or commit per phase when committing is authorized. Keep unrelated refactors and existing user edits out of the change.
4. Complete the verification checklist for each slice. Record results, remaining exceptions, and the next action in the repository copy of this file. Leave unverified items open.

The repository copy at `docs/bootstrap-migration-plan.md` is the working copy for future agents. The other plans in `docs/` provide context on the file moves and internal refactor. Keep those efforts separate from this UI migration.

## Progress tracker

- [x] 0. Protect the current working tree and capture a baseline
- [x] 1. Establish Bootstrap and theme conventions
- [x] 2a. Pilot Search Results
- [x] 2b. Notifications
- [x] 2c. Settings
- [x] 3a. Authentication
- [x] 3b. Landing Page
- [x] 4. App shell and navigation
- [x] 5a. Friends
- [x] 5b. Home
- [x] 5c. Profile and profile dialogs
- [x] 6a. Hangout creation, editing, and Material UI removal
- [x] 6b. Hangout lists, details, search, and controls
- [x] 6c. Mapbox canvas, markers, overlays, and mobile drawers
- [x] 6d. Final CSS removal, dependency cleanup, and integration testing
- [x] 7a. Sidebar, conversation list, search, modes, and row menus
- [x] 7b. Chat header, room navigation, and mobile deep links
- [x] 7c. Messages, reactions, replies, receipts, and call logs
- [x] 7d. Composer, mentions, emoji, voice, and attachments
- [x] 7e. Find, shared content, and chat or group settings
- [x] 7f. UniversalChat, final chat CSS removal, and integration tests
- [x] 8a. Incoming call dialog and ringtone lifecycle
- [x] 8b. Standalone call window, participant cards, video layout, and controls
- [x] 8c. Group-call banners, messages, admin menu, and integration tests
- [x] 9. Global styles, dependencies, and final regression checks

## Starting inventory

The read-only review covered the working tree on `refactor/file-structure` at HEAD `f8702cd`, including local changes. Counts are a baseline to recheck. The review found 20 local CSS files with 16,567 lines, 18 imported files, and 49 JSX style props in 11 files. Direct DOM style changes also exist. The review did not include a build, lint run, or browser test.

Paths below are relative to `client/src/`. The line counts include comments and blank lines.

| Area | Stylesheets | Lines | Risk |
| --- | --- | ---: | --- |
| Global | `index.css`, `App.css` | 489 | High, shared defaults |
| Search | `features/search/pages/SearchResults.css` | 77 | Low |
| Notifications | `features/notifications/pages/Notifications.css` | 286 | Low |
| Settings | `features/settings/pages/Settings.css` | 199 | Medium, avatar cropping |
| Authentication | `features/auth/components/AuthCardLayout.css`, `features/auth/components/AuthSplitLayout.css`, `features/auth/pages/Landing.css` | 2,474 | High |
| Shell | `app/layout/AppShell.css` | 1,324 | High, shared layout |
| Friends | `features/friends/pages/Friends.css` | 1,107 | Medium |
| Home | `features/home/pages/Home.css` | 1,066 | Medium |
| Profile | `features/profile/pages/Profile.css` | 1,783 | High, dialogs and map |
| Hangouts | `features/hangouts/pages/HangoutsMap.css` | 2,077 | High |
| Chats | `features/chats/pages/ChatsPanel.css`, `features/chats/components/universal/UniversalChat.css`, `features/chats/components/chats/room/CallLogMessage.css` | 4,813 | High, shared UI |
| Calls | `features/calls/pages/Call.css`, `features/calls/components/callStyles.css`, `features/calls/components/groupCallMessages.css`, `features/calls/components/IncomingCallModal.css` | 872 | High, media and overlays |

`App.css` was empty. No imports of it or `features/calls/pages/Call.css` were found. Verify both before deletion. The active call layout imports `callStyles.css`.

## Migration rules and design decisions

- Keep React, Vite, routing, authentication, API payloads, socket events, WebRTC, and backend code intact. Preserve loading, empty, error, disabled, and permission states.
- Keep the Bootstrap CSS and JS bundle imports in `main.jsx` once each. Bootstrap is already installed. Avoid adding another component framework or a second Bootstrap runtime.
- Use stock Bootstrap classes for static presentation. Do not replace deleted files with SCSS, CSS modules, injected style blocks, CSS-in-JS, copied inline declarations, or a custom Bootstrap build.
- Use JSX attributes for intrinsic dimensions where appropriate. Prefer Bootstrap utilities for layout. For measured or user-driven values such as crop transforms, textarea height, waveform peaks, and sheet height, first look for a native or Bootstrap alternative. Document any necessary runtime values and their purpose.
- **Proposed vendor exception.** Keep `mapbox-gl/dist/mapbox-gl.css` for map controls, canvas positioning, and markers. Home, Profile, and Hangouts currently import it. Consolidate it into one shared entry if practical. Inventory vendor-rendered UI such as `emoji-picker-react` separately. A literal Bootstrap-only runtime would require evaluating replacements for these integrations. Flag that choice before replacing them or removing functionality.
- Replace MUI date fields with native Bootstrap-styled inputs. Remove unused MUI and Emotion dependencies only after verifying all consumers and updating the client lockfile. Retain Day.js wherever application logic needs it.
- Prefer neutral Bootstrap surfaces and readable contrast in both themes. Bootstrap typography, spacing, and breakpoints will change the appearance. Custom fonts, glass effects, decorative animation, and parallax can be simplified. Record visible differences. Preserve functional feedback and focus indicators.
- Keep `index.css` through the feature migrations. Remove a feature stylesheet and its imports together once all consumers have been converted. Check converted screens without legacy overrides before declaring them complete.

### Component conventions

| Need | Bootstrap starting point |
| --- | --- |
| Page width and alignment | `container`, `container-fluid`, `row justify-content-center`, responsive columns |
| Spacing and layout | `d-flex`, `flex-wrap`, `gap-*`, `p-*`, `m-*`, responsive display utilities |
| Cards and lists | `card`, `card-body`, `list-group`, `list-group-item-action` |
| Buttons and icons | `btn`, theme-appropriate solid or outline variants, accessible names |
| Text and surfaces | `text-body`, `text-body-secondary`, `bg-body`, `bg-body-tertiary`, `border` |
| Avatars and media | `rounded-circle`, `object-fit-cover`, `flex-shrink-0`, `ratio` |
| Inputs and validation | `form-label`, `form-control`, `form-select`, `form-check`, `invalid-feedback` |
| Navigation and overlays | Navbar, Offcanvas, Dropdown, Modal |
| Feedback | `alert`, `badge`, `spinner-border`, `placeholder-glow`, `visually-hidden` |

Verify that each utility exists in the installed distribution. For example, `min-w-0` is not a stock Bootstrap 5.3.8 utility. Use grid sizing, wrapping, and truncation that work with long content. Avoid nested interactive controls. Give each overlay one state owner so React and Bootstrap do not toggle it twice.

Extract repeated patterns into `client/src/shared/components/` as real reuse emerges. Candidates include `Avatar`, `AppModal`, `ConfirmModal`, `LoadingSpinner`, `EmptyState`, `PageHeader`, and `UserCard`. Keep business logic in its feature.

## Execution plan

### Phase 0 — Protect and measure

- From the repository root, inspect `git status --short --branch`, `git diff --stat`, and `git diff --cached --stat`. The initial review found numerous deleted legacy paths and edits to chat and planning files. Preserve those changes. Do not restore, stage, stash, or commit them as part of the migration.
- Identify the intended refactor baseline. Once it is available, use a dedicated branch such as `refactor/bootstrap-migration` if consistent with the user's Git workflow. Creating a branch alone does not isolate uncommitted changes.
- From `client/`, run `npm run lint` and `npm run build`. Record pre-existing errors and warnings. Use `npm run dev` for local browser checks. The client currently has no test script.
- Capture baseline screenshots at narrow phone, tablet, and desktop widths in both themes. Include public pages, authenticated navigation, busy list views, maps, chat overlays, and call controls where accessible. Use test data and record any unavailable flows.
- Inventory CSS imports, shared selectors, computed styles, DOM queries, direct style mutations, media queries, and dependency-provided styles. Identify scripts that rely on classes before removing them.

**Exit condition —** The working baseline, existing failures, accessible screenshots, and outstanding test prerequisites are recorded.

### Phase 1 — Foundation and theme bridge

- Inspect `main.jsx`, `index.css`, `app/layout/HeaderBar.jsx`, and `features/auth/pages/Landing.jsx`. Both theme toggles currently write `data-theme` and persist `linqly.theme`.
- Centralize theme initialization and updates. Preserve the saved preference and apply `data-bs-theme` to the document root. Temporarily mirror `data-theme` while old styles and map observers still use it. Keep a single source of truth.
- Track global overrides in `index.css` for buttons, cards, dropdowns, typography, and focus. Also check the unscoped `.btn-primary` and `.form-check-input` rules in `ChatsPanel.css`. Scope or retire leaking rules as their consumers migrate. Test other routes whenever a shared rule changes.
- Establish accessible button variants, contrast, keyboard focus, and overlay handling. Verify theme changes from Landing and HeaderBar, page reloads, direct navigation, and map theme updates.

**Exit condition —** Bootstrap and legacy pages follow one persisted theme, and unmigrated features remain usable.

### Phase 2 — Pilot and small pages

**2a. Search Results** — Start with `features/search/pages/SearchResults.jsx` and its 77-line stylesheet.

1. Inspect the `/app/search` route, `ResultSkeleton`, result list, and action handlers. Record the existing query, return navigation, and pagination behavior.
2. Replace `search-results-*` presentation classes with responsive columns, list or card utilities, placeholders, and theme-aware text. Use image dimensions and Bootstrap avatar utilities. Check long names, missing photos, and narrow screens.
3. Keep profile navigation and row actions distinct. Check mouse, Enter, Space, and Tab behavior. A message or friend action must not also open the profile.
4. Exercise no query, loading, no matches, error, results, mutual friend counts, pending and blocked states, friend requests, opening a chat, pagination, and Back. Use test accounts or mocks for actions with side effects.
5. Remove the stylesheet import and `SearchResults.css` in the same change. Check for residual selectors. Inspect the page with legacy rules temporarily disabled in browser tools, then run the per-slice checks.

**2b. Notifications** — Convert the page, grouped lists, tabs or filters, badges, and actions. Verify unread counts, date groups, request actions, and the shared header dropdown. Remove `Notifications.css` after both surfaces pass.

**2c. Settings** — Convert forms, sections, switches, avatar previews, and validation. Verify save, cancel, loading, errors, image drag, zoom, crop, and upload. Separate calculated crop values from fixed styles before removing `Settings.css`.

### Phase 3a — Authentication

Convert `AuthCardLayout` and `AuthSplitLayout` with Login, Register, Forgot Password, and Reset Password. Test input labels, password visibility, validation, submission, recovery links, redirects and mobile stacking. Remove the two authentication layout stylesheets after checking all consumers. Leave Landing unchanged.

### Phase 3b — Landing Page

Rebuild Landing sections using the grid and cards. Retire unused `.reveal` observers, animation delays, scroll handlers, and parallax transforms alongside the affected markup. Keep navigation, calls to action, theme switching, and reduced-motion behavior usable. Remove `Landing.css` after verifying its consumers.

### Phase 4 — App shell and navigation

Convert Sidebar, HeaderBar, and AppShell using responsive navigation, Offcanvas, Dropdown, flex, and scroll utilities. Preserve `Outlet`, active links, search, notification actions, and logout. Verify backdrop cleanup, focus return, Escape, scroll locking, and stacking with incoming calls and floating chat. Floating chat must stay hidden on both chat routes. Test shell height and independent scrolling on mobile before removing `AppShell.css`.

### Phase 5 — Friends, Home, and Profile

- **Friends** — Convert user lists, tabs, request controls, menus, and empty states. Verify relationship actions, loading indicators, and long names.
- **Home** — Convert feed cards and map wrappers. Move theme observation to the shared Bootstrap theme. Test map resizing, theme changes, and navigation.
- **Profile** — Convert profile sections and all edit, interests, privacy, and avatar dialogs. In `BasicInfoModal.jsx`, use a labeled native date field with Bootstrap styling. Preserve nullable birthdays, the future-date restriction, and the existing `YYYY-MM-DD` value without timezone shifts. Verify map display and profile editing.

Remove each page's CSS independently after testing its dialogs and shared consumers.

### Phase 6 — Hangouts and maps

**6a. Hangout creation, editing, and Material UI removal** — Convert the creation and editing dialog to Bootstrap and native datetime-local. Preserve local Day.js conversion, ISO payloads, duration, pin selection, past-date rules and unchanged edit timestamps. Remove only obsolete modal rules. Audit MUI and Emotion imports and defer package cleanup.

**6b. Hangout lists, details, search, and controls** — Convert list and detail cards, confirmation dialogs, search, radius and location controls. Preserve join, leave, request, attendee, sharing and navigation actions. Check loading, permission, empty and error states. Keep CSS used by the map and drawers.

**6c. Mapbox canvas, markers, overlays, and mobile drawers** — Preserve usable map height and resize after navigation, drawer changes and rotation. Inspect DOM-created markers and replace styling classes with Bootstrap utilities or supported marker options. Move behavioral selectors such as `.map-overlay` and `.location-note-bubble` to refs or data attributes where needed. Verify pin selection, touch dragging, overlay clicks, background scrolling and theme updates.

**6d. Final CSS removal, dependency cleanup, and integration testing** — Verify all consumers before removing HangoutsMap.css and its import. Keep Mapbox vendor CSS. Recheck the entire repository for MUI and Emotion consumers before removing unused direct dependencies and updating the client lockfile. Retain Day.js for business logic. Repeat the end-to-end Hangouts matrix including permissions, sharing, editing, search, attendance, map interaction and responsive layouts in both themes.

### Phase 7 — Full and floating chats

`ChatsPanel.jsx` and `UniversalChat.jsx` both import `ChatsPanel.css`. Keep it until both consumers and their shared components are ready. Verify each slice in the full chat and floating chat where applicable.

**7a. Sidebar, conversation list, search, modes, and row menus** — Convert the full chat sidebar, mode toggle, conversation search, unread indicators, creation controls and row actions. Audit DOM selectors and dropdown ownership before retiring sidebar-only CSS. Preserve current archive behavior.

**7b. Chat header, room navigation, and mobile deep links** — Convert the chat header, call actions and room navigation. Verify mobile Back and fix initial room selection on narrow deep links.

**7c. Messages, reactions, replies, receipts, and call logs** — Convert message lists, bubbles, replies, timestamps, reactions, receipts and call logs. Preserve scroll position and jump highlighting.

**7d. Composer, mentions, emoji, voice, and attachments** — Convert the composer, auto-growing text, mentions, emoji, voice recording, attachments, previews and send states.

**7e. Find, shared content, and chat or group settings** — Convert Find and shared overlays, mute menus, nicknames, group membership, permissions and settings.

**7f. UniversalChat, final chat CSS removal, and integration tests** — Convert floating chat open, minimize, restore, close, route changes and overlay placement. Audit final shared CSS consumers before removing their imports and run full and floating chat integration tests.

Audit `.msg-react-picker`, `.msg-more-menu`, `.chat-mute-menu`, and `.msg-jump-highlight`. Move behavior to refs, data attributes, or React state and use Bootstrap classes for highlighting. Verify outside clicks and focus handling. Test live updates with two test sessions when available. Do not change socket contracts or message handling. Remove the three chat stylesheets only after their respective consumers pass.

### Phase 8 — Voice and video calls

**8a. Incoming call dialog and ringtone lifecycle** — Convert the incoming dialog, preserve response actions, verify focus, playback recovery and cleanup, and remove IncomingCallModal.css after checking its consumers.

**8b. Standalone call window, participant cards, video layout, and controls** — Convert the /call layout and controls. Preserve media refs, track attachment, mute and camera state, connection handling and permission errors. Verify audio-only, video, reconnect, end and return to chat. Audit callStyles.css and confirm Call.css is unused before removal.

**8c. Group-call banners, messages, admin menu, and integration tests** — Convert group-call surfaces and check all importers of groupCallMessages.css before removing it. Exercise group layouts, accept, decline, reconnect and end with controlled test sessions. Verify group call messages in chats and the standalone /call route. Preserve the group feature flag.

### Phase 9 — Final cleanup

1. Recheck for custom variables, typography classes, global resets, body and root height dependencies, and theme observers. Migrate remaining consumers before removing the `index.css` import and file. Confirm `App.css` remains empty and unused, then remove it.
2. Remove the temporary `data-theme` mirror after all readers use the shared theme or `data-bs-theme`. Keep `linqly.theme`. Verify refresh and direct links in both modes.
3. Remove obsolete selectors, unused animation code, and inactive MUI and Emotion packages. Review the dependency and lockfile diff. Confirm Bootstrap is loaded once. Document remaining vendor and measured runtime styling.
4. Run the full route matrix and compare with baseline screenshots again after all global overrides are gone. Confirm no functionality depends on disabled or deleted CSS.

## Verification for every slice

- [ ] Review the diff for unrelated changes. Confirm all importers of each deleted file were migrated.
- [ ] Run the client build and lint. Record failures, including existing ones. Resolve regressions introduced by this slice.
- [ ] Check widths around 375, 768, and 1440 pixels, plus relevant breakpoint boundaries. Check both themes, zoom, long content, scrolling, and overflow.
- [ ] Check labels, keyboard focus, tab order, visible focus, contrast, Escape, focus restoration, and touch targets.
- [ ] Check loading, empty, populated, error, disabled, and permission states as applicable. Verify console errors and failed asset requests.
- [ ] Recheck shared consumers and adjacent routes. Use controlled test data for actions that affect other users.
- [ ] Record verified results, untested flows, visible differences, and any exception. If a regression occurs, isolate the affected slice and preserve unrelated working changes.

### Repeatable checks

Run these from `client/` in PowerShell. The searches are an audit aid. Inspect dynamic class names, vendor imports, and runtime values manually.

```powershell
npm run lint
npm run build
rg --files src public -g '*.css' -g '*.scss' -g '*.sass' -g '*.less'
rg -n '\.(css|scss|sass|less)\b|<style\b|@mui/|@emotion/' src index.html
rg -n 'style\s*=|\.style\b|var\(--|data-theme|data-bs-theme' src
rg -n 'closest\(|querySelector|classList\.|className\s*=' src -g '*.js' -g '*.jsx'
git diff --check
git status --short
```

For the final route pass, cover `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/app`, `/app/search`, `/app/notifications`, `/app/settings`, `/app/friends`, `/app/profile`, `/app/profile/:username`, `/app/map`, `/app/chats`, `/app/chats/:chatId`, and `/call`. Use valid test parameters and verify protected redirects.

**Definition of done —** No Linqly-authored stylesheets or stale imports remain. Bootstrap supplies static UI styling. Remaining vendor styles and calculated runtime values are itemized. Theme persistence and shared flows work across the route matrix. Build and lint results are recorded with no new failures. Any unverified behavior is explicitly listed before sign-off.

## Agent handoff

**Current state —** Completed Phase 9 on 2026-12-25 on `refactor/file-structure` at `f8702cd`. No staging, branch change, commit or push. Keep the untracked plan, theme module, notification avatar, shared avatar cropper, AuthForm and LandingPreviews with the migration.

**Next action —** Review the unstaged migration and schedule live verification of the remaining fixture-only flows.

### Phase 0 — Baseline captured

- Inspected status and both diff stats. The initial unstaged diff covered 142 files (+91/−495), including legacy deletions, chat edits and refactor notes. The index was empty. The current refactor checkout including untracked plans is the baseline.
- Client build passed with a chunk over 500 kB. Lint failed with 55 errors and 40 warnings, including hook and Fast Refresh findings. No client test script. Used npm.cmd where PowerShell blocked npm.ps1.
- Rechecked 20 local stylesheets and 42 media queries. The starting inventory above reflects the pre-pilot paths. Shared imports include ChatsPanel and group call styles. Vendor consumers include Mapbox, MUI date inputs and the emoji picker. DOM dependencies include Landing reveal elements, map markers, drawer focus and scroll locking, chat menus, dropdowns, highlights and composer sizing. No script depends on Search Results classes.
- Captured Chromium screenshots in local temporary storage under `%TEMP%/linqly-bootstrap-1223` (before and after). Landing, authenticated navigation, populated Search, paused Map and empty Messenger were checked at 375, 768 and 1440 px in light and dark modes with mocked network responses. A long unbroken display name caused horizontal overflow at all three widths before conversion.

### Phase 1 — Theme bridge implemented

- Bootstrap 5.3.8 CSS and bundle remain imported once each in main.jsx. It initializes shared/ui/theme.js before rendering. Landing and HeaderBar subscribe to the same root theme and toggle it through one function. Keep `linqly.theme`, `data-bs-theme` and the temporary `data-theme` mirror synchronized.
- Use native controls, light buttons on dark surfaces and dark buttons on light surfaces, with explicit matching border utilities for outlines. Keep visible keyboard focus and a single owner per overlay. Global button borders, padding and focus, cards, dropdowns, typography and input focus remain overridden in index.css. ChatsPanel.css still has unscoped .btn-primary and .form-check-input rules. No shared CSS changed.
- Build passed with the baseline warning. Lint returned to the baseline counts. Checked both toggles, persisted preferences, reloads and direct navigation. Verified the root attribute used by Home and Hangouts observers on the paused map. Live map tiles and style transitions, real accounts, floating chat overlays and call controls remain unverified.

### Phase 2a — Search Results converted

- Converted features/search/pages/SearchResults.jsx and removed its sole stylesheet import and SearchResults.css. No residual selectors in client/src. Bootstrap columns replace the 800 px cap. Actions stack below profiles under 576 px. Initials and photos retain 48 px dimensions. Neutral alerts, placeholders and separate native profile and action buttons replace the clickable wrapper.
- Preserved trimmed query, 15 results per page, reset on query change, previous history entry or replacement with /app/friends, and existing relationship and chat handlers. Tested no query, loading, no matches, simulated failure, populated results, long names, photo and fallback, mutual counts, incoming/outgoing pending and blocked states, friend request, direct chat navigation, Prev/Next and both Back paths. Checked mouse, Tab, visible profile focus, Enter, Space and header search Escape with retained input focus. Requests and chat creation were mocked. Expected console responses were the signed-out 401 and deliberate search 500.
- Checked both themes at the baseline widths plus 320, 575/576, 767, 991/992 and 1199/1200 px. No document overflow with the long name. Also checked 125% CSS zoom at 720 px. With local styles disabled, Search itself fit at 375 px in both themes. The surrounding legacy shell expanded to 1184 px due to unsized imagery. Recheck shell sizing in Phase 4. Physical touch devices, browser-level zoom and live service flows remain unverified.
- Build passed with the same chunk warning. Lint still reports 55 errors and 40 warnings. Targeted ESLint passed for all changed JS and JSX. Git diff whitespace check passed. No Phase 2b work.

### Phase 2b — Notifications converted

- Migrated Notifications.jsx, NotificationsList.jsx and the HeaderBar bell, dropdown and live banner to stock Bootstrap 5.3.8. Added NotificationAvatar.jsx for the list and banner. The existing hook exposes initial loading, ready and fetch failure states. Polling, socket subscriptions, request handlers and API contracts are unchanged.
- Removed Notifications.css and its import after checking both surfaces. Removed obsolete notification rules from AppShell.css and Home.css. The Home Updates wrapper now uses a scrollable Bootstrap ratio box in place of the fixed list height. No stale notification selectors or imports found. 18 local CSS files remain.
- The bell shows the unread count. Unread rows have badges, actions are separate native buttons, filters use pressed states and the dropdown has a working close button in place of the inactive options icon. React owns the panel. The compact header title can truncate at narrow widths. The page heading stays visible.
- Chromium with mock data covered the page and dropdown at 375, 768 and 1440 px in light and dark modes, long unbroken names and titles, images and initials, loading, empty, simulated 500 and populated results. Checked intermediate widths from 320 to 1200 px and 125% CSS zoom. Both notification surfaces fit at 375 px with local styles disabled. The unmigrated surrounding shell still overflows in that test.
- Checked all filters, Today/This week/Earlier, unread and bulk read state, clear, dismiss, friend and hangout accept/decline, See all, message navigation, outside click, Enter, Space, Tab and Escape with focus return. Simulated the registered notifications:refresh callback and verified the new item and dismissible banner. Rechecked Home Updates and Search Results pagination. The simulated 500 was the only console error in the final run.
- Client build passed with the existing chunk warning. Lint remains at 55 errors and 40 warnings. Notifications and HeaderBar pass targeted ESLint. Home.jsx retains its unrelated map effect error at line 416. Git diff whitespace check passed. Live server delivery, group call joining, physical touch devices and native browser zoom remain unverified. No Settings work.

### Phase 2c — Settings converted

- Converted `features/settings/pages/Settings.jsx` to Bootstrap 5.3.8 with the shared theme. Removed its sole stylesheet import and deleted Settings.css after checking consumers. 17 local CSS files remain. The eight privacy fields keep their three audience options as labeled groups of pressed buttons. The profile form retains server validation, trimmed username submission and read-only email.
- Added `features/settings/components/AvatarCropper.jsx`. The circular preview replaces the fixed square and shaded surround. The same 256 × 256 canvas draws the selected image and exports the transparent PNG. Offsets use the displayed canvas width to translate drag distance into image coordinates. Zoom stays within 1×–3× and offsets are clamped to the image. A native range controls zoom with a neutral SVG indicator. All runtime geometry uses canvas coordinates or SVG attributes. No inline styles or CSS exceptions remain in Settings.
- Added explicit image and privacy errors, restored the prior choice on failed privacy saves, and waited for privacy loading before scrolling to the deep link. Checked loading, read-only email, invalid and taken usernames, trimmed save, disabled saving controls, privacy selection and failures, Back to app and the privacy deep link. Checked file selection, invalid images, mouse and emulated touch drag, arrow keys, zoom, preview, Cancel, Escape, focus return, failed upload and retry. Controlled landscape and portrait uploads matched the preview PNG byte for byte.
- Chromium covered light and dark at 375, 768 and 1440 px with and without the cropper. No horizontal overflow at those widths or the additional breakpoint checks from 320 to 1400 px. Checked 125% CSS zoom and verified the Settings content and drag behavior at 375 px in both themes with local styles disabled. The legacy shell still depends on its CSS. Search Results pagination and the Notifications page, dropdown, actions and simulated refresh passed regression checks.
- Production build passed with the existing large chunk warning. Full lint remains at 55 errors and 40 warnings. Targeted Settings ESLint and git diff whitespace checks passed. Mocked errors intentionally returned 400, 409 and 500. Live account persistence, remote image storage, physical touch devices and browser-level zoom remain unverified. No Phase 3 work.

### Phase 3a — Authentication converted

- Split Phase 3 into Authentication and Landing Page. Converted AuthCardLayout, AuthSplitLayout, Login, Register, ForgotPassword and ResetPassword. Added `features/auth/components/AuthForm.jsx` for shared fields, alerts, password visibility and pending submissions. Removed AuthCardLayout.css and AuthSplitLayout.css after checking consumers. 15 local stylesheets remain. No authentication layout or form requires inline styling. Verified unchanged file hashes for Landing.jsx, Landing.css and index.css.
- Bootstrap cards now share the Linqly mark, headings, labels and footer styling. Login and Register retain opposite desktop panel positions, copy and three outlined circles. The visual panel hides below 992 px instead of the old 920 px cutoff. Removed the decorative slide animation. Register retains its single form, five fields, validation and availability check. A native select replaces the custom gender menu with the same choices. Password fields previously had no visibility buttons in this checkout. Added keyboard-accessible Show and Hide controls with masking by default.
- Chromium checked all four pages in both themes at 375, 768 and 1440 px with legacy styles enabled and disabled. Checked 320 px, sides of the Bootstrap breakpoints up to 1400 px and 125% CSS zoom. No horizontal overflow found. Controlled mocks covered keyboard password toggles, disabled and pending buttons, registration validation, taken and available usernames, normalized request bodies, error and success feedback, missing reset parameters, recovery, redirects to login and /app, and navigation between pages. Expected mock responses included signed-out 401 and error 400. No live credentials, email delivery or server session persistence tested.
- Search pagination, Notifications page and dropdown, simulated refresh, Settings profile and privacy updates and avatar upload passed mocked regression checks. Physical devices and native browser zoom remain unverified. Production build passed with the existing large chunk warning. Lint stayed at 55 errors and 40 warnings, including the pre-existing Register username effect finding. Git diff whitespace check passed. No Phase 3b changes.

### Phase 3b — Landing Page converted

- Converted `features/auth/pages/Landing.jsx` and extracted the illustrated friend, hangout, chat, arrival and plan previews to `features/auth/components/LandingPreviews.jsx`. Preserved section order, copy, original PNG assets, CTA targets, centralized theme controls and the signed-in redirect. Removed the sole import and 1,950-line Landing.css. 14 local CSS files remain. No inline styles, custom styles or new dependencies for Landing. Verified the index.css hash was unchanged.
- Replaced glass, particles, grids and floating motion with a monochrome Bootstrap gradient and static message and pin illustrations. Removed the parallax listener and transforms, animation frames, reveal observer, delayed entrances, sheen, chevron motion, transition overlay and 320 ms navigation timer. The old desktop header and hero could remain hidden under reduced motion. They now render immediately. The fixed navigation includes the Linqly mark on larger screens and keeps the theme control available on phones.
- Retained the three-line headline and alternating desktop steps. The product previews now stack beneath their copy on smaller screens and stay visible on phones, making the phone page longer. Use cases use spacing instead of boxed cards. Local Chromium captures under `%TEMP%/linqly-bootstrap-1223` include `hero-before*`, `hero-after*`, `a-landing-before-*` and `a-landing-after-*` for comparison. The latter two sets use reduced motion.
- Checked light and dark at 320, 375, 768, 992 and 1440 px, plus intermediate widths and Bootstrap breakpoints, with and without local styles. Verified image decoding, three-line heading, no horizontal overflow, keyboard focus, theme persistence after reload, all ten link destinations, both section anchors and the signed-in redirect. Also checked 125% CSS zoom. The existing Privacy, Terms and Contact links still point to `#`. No destination pages were supplied.
- Mocked authentication regression tests passed for all four pages, including validation, toggles, pending states, errors, recovery and redirects. Expected mock responses included 401 for signed-out refresh and 400 for rejected submissions. Build passed with the existing large chunk warning. Lint stayed at 55 errors and 40 warnings. Targeted Landing ESLint and Git whitespace checks passed. Live authentication, physical touch devices and native browser zoom remain unverified. No Phase 4 work.

### Phase 4 — App shell and navigation converted

- Converted AppShell, Sidebar and HeaderBar to Bootstrap 5.3.8. Removed AppShell.css after checking its consumers. No authored shell style props, new dependencies or index.css changes. 13 local CSS files remain. Retained protected routing, Outlet, theme storage, search history, notification logic, call integration and both chat exclusions.
- At 992 px and above the sticky sidebar keeps its stored collapse preference. Below that breakpoint a Bootstrap Offcanvas frees the full width for content. Bootstrap manages focus, backdrop, scroll lock and account dropdown. React retains search and notifications. Both logout controls share a native confirmation dialog.
- Before and after Chromium screenshots in %TEMP%/linqly-bootstrap-1223 use pre and extra prefixes. At 375 px the content grew from 303 to 375 px. At 1440 px it grew from 1200 to 1256 px. Intrinsic shell image dimensions and containment of the floating chat integration resolved the previously observed unstyled overflow. Reproduced 1024 px document width at 320 px before migration. With local styles disabled after migration, Search and the shell fit in both themes at all requested widths and 991 px.
- Mocked Chromium checks covered light and dark at 320, 375, 768, 992, 1200 and 1440 px across Home, Friends, Search, Notifications, Settings, both Profile routes, Map and both chat routes. No document or header horizontal overflow. Verified Escape, Tab, Enter, backdrop click, focus return, scroll unlock, resize and route dismissal, collapse persistence, theme reload, search and pagination, account navigation, logout cancellation and confirmation, and signed-out redirect. Tested notification actions, empty and error states, simulated refresh and banner dismissal, floating chat and simulated incoming call display and decline.
- Map canvas measured 1256 × 722 at 1440 × 800, 1355 × 722 after collapse and 375 × 727 on mobile. Sidebar collapse signals Mapbox through its existing window resize handling. Checked the load gate and denied-location state. Live tiles, geolocation, WebRTC, network services and physical touch devices remain unverified.
- A 55-message fixture scrolled independently at 320, 375 and 1440 px with an 800 px document and viewport. The existing single-column ChatsPanel starts on the list even on a detail URL. Select the active row to enter the room. Revisit deep links in Phase 7.
- Production build passed with the existing large chunk warning. Full lint remains at 55 errors and 40 warnings. Layout ESLint and Git whitespace checks passed. No Phase 5 work.

### Phase 5a — Friends converted

- Converted features/friends/pages/Friends.jsx and removed the only import and Friends.css after checking selectors, including profile-avatar-card. No JavaScript selector dependencies, authored style props, dependencies or edits to index.css. 12 local CSS files remain. Reused NotificationAvatar and the shared theme hook. Local components cover search, profile preview, friend and relationship rows, confirmation, loading and empty states.
- The profile, friends and request panels stack on phones. At md the two lists share a row, and at xl all three panels share a row. Long row names truncate, profile text wraps and action buttons stay visible. Compared fbefore and fafter screenshots in %TEMP%/linqly-bootstrap-1223 at 375, 768 and 1440 px in both themes. Long names previously produced a 1068 px document at 375 px and a 2089 px document at 1440 px.
- Mocked Chromium checks passed in both themes at 320, 375, 575/576, 767/768, 991/992, 1199/1200 and 1440 px, including both desktop sidebar states, mobile Offcanvas navigation and no horizontal overflow. Verified Bootstrap 5.3.8 classes and tested without local CSS. The unstyled UniversalChat image intercepted clicks, so the isolated Add Friends test hid that widget in the browser fixture only. Normal tests kept floating chat enabled.
- Exercised incoming requests, outgoing cancellation, user search, relationship badges, filter, pagination, unfriend, block, profile preview and navigation, direct chat, Tab, Enter, Escape, dialog and menu focus return, pending locks, repeated clicks, failed actions, list recovery, empty states, missing avatars and 200 friends. Connected the previously unused cancel handler to sent requests. Blocked remains a status only, as Friends had no unblock control. Simulated friends:request, friends:accepted and presence:update. Live services and physical devices remain unverified.
- Search pagination, notification refresh and actions, Settings validation, save and avatar upload passed mocked regression checks. Build passed with the existing chunk warning. Friends ESLint and Git whitespace checks passed. Full lint fell from 55 errors and 40 warnings to 49 errors and 36 warnings. Preserve this new baseline. No Home or chat changes.

### Phase 5b — Home converted

- Converted features/home/pages/Home.jsx, extracted features/home/components/HomeMapPreview.jsx and removed the only Home.css import and file. Keep the new component with the migration. No new dependencies, custom styles, authored inline styles or index.css edits. 11 local CSS files remain. Reused NotificationsList, NotificationAvatar, resolveAvatarUrl, the existing notification hook and useDarkMode. Retained the existing positional Recent Chats badges (2 and 1), which are not server unread counts.
- Home keeps the greeting, active hangouts, map, recent chats, Updates, People & Places and presence links. Replaced fixed panel heights, nested navigation and marker animations with responsive columns, full-row links and static contrasting markers. The map legend and Open map button sit below the preview, clear of attribution. Compared hbefore and hafter screenshots in %TEMP%/linqly-bootstrap-1223 at 375, 768 and 1440 px in both themes. At 1440 px long chat content previously expanded the document to 1945 px and now fits.
- Tested the installed Mapbox GL renderer with intercepted background-only style responses and simulated location. Retained vendor CSS and vendor-generated canvas and marker positioning. The same canvas persisted across light-v11/dark-v11 switches and resizes, with one user pin and six hangouts. ResizeObserver refits bounds when the container changes. Canvas measured 270 × 203 at 320 px and 450 × 517 at 1440 px, widening to 489 × 517 with collapsed navigation. Checked loading, missing token, denied permission, failed style, map clicks, keyboard opening and repeated route returns. No live maps, tiles, physical GPS or server calls verified.
- Mocked Chromium checks passed in both themes at 320, 375, 575/576, 767/768, 991/992, 1199/1200, 1399/1400 and 1440 px without horizontal overflow. Normal checks included UniversalChat, expanded and collapsed navigation and mobile Offcanvas. Isolated checks disabled local styles and hid the unstyled floating chat in the test fixture only. Verified Bootstrap utilities, visible keyboard focus, long content, avatar fallbacks, empty/loading/error states, profile names, hangout and chat links, presence links, notification acceptance and simulated notification, message and hangout refresh. Socket listener counts returned to baseline on remount.
- Mocked Friends, Search pagination, Notifications and Settings regressions passed. Production build passed with the existing chunk warning. Home ESLint and Git whitespace checks passed. Full lint now reports 48 errors and 36 warnings, down one error. Physical devices and live services remain unverified. No Phase 5c work.

### Phase 5c — Profile and profile dialogs converted

- Converted Profile and its five dialog components to Bootstrap 5.3.8. Removed Profile.css, leaving 10 custom CSS files. No authored inline styles. ProfileDialog uses native dialog focus and dismissal with dirty-state confirmation and pending-save protection. ProfileMapPreview observes size changes and switches styles in place. Kept Mapbox vendor CSS.
- Moved AvatarCropper to shared/components. Settings retains 256px circular PNG output and Profile uses 220px square PNG output. Keep the new shared and Profile files, including interests.js. Native optional birthdays use calendar dates and YYYY-MM-DD or null. Profile no longer uses MUI or Day.js. Keep packages for Hangouts.
- Compared before/after captures. Local Chromium with mocked services passed both themes at 320, 375, 768, 992, 1200 and 1440px and intermediate breakpoints, both sidebar states, mobile navigation, UniversalChat and isolated Bootstrap checks. No horizontal overflow. Installed Mapbox GL with mocked styles passed marker, resize, theme, cleanup and failure checks. At 1440px the canvas widened from 734 to 800px on collapse.
- Verified redirects, owner, friend, stranger, restricted and missing profiles, audience previews, relationship and chat actions, hangout actions, keyboard focus, discard, duplicate prevention, validation, failed saves and retry. Pacific timezone tests covered leap day, future dates and clearing birthdays. Tested the existing unused PrivacySelectorModal separately. Reporting remains local feedback only.
- Mocked Home, Friends, Settings (including crop), Search and Notifications regressions passed. Build passed with existing chunk warning. Changed-file lint and whitespace passed. Full lint dropped from 48 errors and 36 warnings to 44 errors and 34 warnings. Live accounts, sockets, map tiles and physical devices unverified. Stopped before Phase 6.

### Phase 6a — Hangout creation and editing converted

- Split Phase 6 into 6a–6d. Converted HangoutModal.jsx to a native dialog with Bootstrap 5.3.8, centralized theme, scrollable form body, labeled switches, discard confirmation on accidental dismissal and pending-save protection. HangoutsMap.jsx passes Day.js edit defaults and receives the validated start. Invalid or missing dates no longer yield a NaN duration. No authored modal inline styles.
- Removed 85 lines from HangoutsMap.css covering create/cancel buttons, MUI and obsolete modal form selectors. Keep shared confirmation styles, controls, drawer, marker and Mapbox CSS. 10 custom stylesheets remain. No application imports of MUI or Emotion found. Both HangoutModal and HangoutsMap use Day.js. Packages and lockfiles unchanged until 6d.
- Local Chromium with intercepted API calls, simulated geolocation and installed Mapbox GL with mocked background styles. Before and after POST /hangouts and PATCH /hangouts/h1 payloads matched exactly including location, visibility, limits, join policy, creation-only group chat and UTC timestamps. Checked pin selection, edit from details, blank/invalid inputs, duration limits, cancellation, failed save, retry and duplicate prevention. Asia/Manila and America/Los_Angeles covered midnight, past creation versus editing, DST gaps and unchanged repeated-hour timestamps including milliseconds. New ambiguous local times follow the browser's earlier offset.
- Compared hcap and hafter captures under %TEMP%/linqly-bootstrap-1223. Native date display follows browser locale. Both themes passed 320, 375, 768, 992, 1200 and 1440px, breakpoint transitions, expanded/collapsed navigation and isolated Bootstrap checks. Verified Tab visibility at 320px, Escape, backdrop, scroll lock, focus return and map detail retention. No normal horizontal overflow. With all local styles disabled the underlying page measured 528px at 320 and 375px. The isolated dialog fit. Recheck the surrounding page in 6c/6d.
- Mocked Profile, Home, Settings and Friends regressions passed. Production build passed with existing chunk warning. Full lint unchanged at 44 errors and 34 warnings. Modal lint and Git whitespace checks passed. No live writes, tiles, physical devices or other browsers tested. Stopped before 6b.

### Phase 6b — Hangout lists, details, search and controls converted

- Converted HangoutsPanel, ControlsPanel, HangoutDetailCard, MapSearch, RadiusControls, MapActions and HangoutsLoadingEmpty. HangoutsMap now uses a local HangoutList for all three lists. Kept map selection and flyTo, dismissing the list drawer or collapsing the mobile list on selection. Reused NotificationAvatar and the existing avatar resolver. Keep the new HangoutConfirmation and LocationSwitch files. Attendee links and controls are separate keyboard targets. Confirmations use native dialog focus, Bootstrap styling, pending locks and retryable errors.
- Removed 1,072 net lines of panel, list, detail, attendee, search, control and dialog styling from HangoutsMap.css (1,992 to 920 lines). 10 local stylesheets remain. No inline styles in converted content. Preserve map-overlay click exclusion, location-note-bubble queries, overlay dimensions and position hooks, Mapbox CSS and the Phase 6a dialog. Dynamic sheet height, marker DOM styles and existing detail scroll locking remain. No package changes.
- Compared bbefore and bafter captures in %TEMP%/linqly-bootstrap-1223. Bootstrap lists wrap long content, the details card scrolls with its panel and participant status and profile controls are separate. Local Chromium covered both themes at 320, 375, 768, 992, 1200 and 1440px, intermediate breakpoints, both sidebar states, mobile navigation, tablet drawers and mobile sheet content. No normal page overflow. Retested long names with 33 attendees after overriding legacy button nowrap using Bootstrap text-wrap.
- With application CSS disabled the migrated panels fit. The prior 528px document width did not recur in this fixture. At 320 and 375px document and page widths matched the viewport, but the canvas container had internal scroll widths of 465 and 492px with a draft pin. The panel results do not establish map independence. Recheck canvas, overlays, pins, floating actions, drawers, gestures and page overflow in Phase 6c.
- Mocked HTTP, geolocation, Mapbox styles, geocoding and directions. Checked list counts and toggles, empty/loading, search, radius, recenter, pin and list selection, membership and approval states, capacity, status, profile navigation, both sharing switches and notes, route toggling, delete, removal, closed notice, Escape, backdrop, focus return, failures, retries and repeated clicks. Simulated hangout:new, hangout:update and hangout:attendeeStatusUpdated listeners. Retested Phase 6a creation/editing and timestamps, UniversalChat, Home and Profile maps. No live accounts, sockets, tiles, physical devices or other browsers verified.
- Phase 6b follow-up on the same checkout. The 375px screenshot showed the floating Controls button covering part of the attendee menu. Moved AttendeeActions beside the status badge within the row and used a trigger ref for focus return. Added the existing map-overlay click guard to the details panel. No changes to map or drawer positioning. Compared bafterdetail375 and brecheck375 captures. In both themes at all six requested widths and 575, 576, 767, 991 and 1199px, the trigger passed pointer hit testing, opened Remove and regained focus on Escape. Mocked host actions and failure retries passed again.
- Build passed with existing chunk warning. Modified panel component lint and Git whitespace passed. Full lint fell from 44 errors and 34 warnings to 40 errors and 34 warnings. Existing HangoutsMap hook warnings and MapOverlayDrawer ref error remain. Stop before Phase 6c.

### Phase 6c — Mapbox canvas, markers, overlays and drawers converted

- Converted HangoutsMap, MapCanvas, MapGate and MapOverlayDrawer to Bootstrap 5.3.8. Removed obsolete hooks from the Phase 6b panel wrappers. Keep the new components/HangoutSheet.jsx and components/mapMarkers.js. Removed all 920 CSS lines. HangoutsMap.css remains empty and imported for 6d. 10 local CSS files remain. Keep Mapbox vendor CSS and index.css. No package changes.
- One authored style prop remains in HangoutSheet for measured snap and drag height. The mobile list reserves space for attribution and controls, with a 72px collapsed state, 45% intermediate target and 85% expanded target capped by available map height. Native dialogs provide modal focus for controls and tablet drawers. Details stay next to the map, and floating actions yield to details. Canvas-only click handling replaces map-overlay selectors. Pins and avatar images have explicit dimensions, notes use text nodes, and offscreen hangout pins are inert. Removed marker animations and DOM styling. Mapbox owns its own projection and layer rendering.
- A single map instance observes its container. Radius and theme changes preserve the viewport. Style reloads bypass diffing to reliably restore markers and routes. Location pins for a hangout require open details and membership. No API, socket or backend changes. Existing Phase 6a form and Phase 6b attendee menu retained.
- Chromium with the empty stylesheet disabled, both themes and draft pins at 320, 375, 768, 992, 1200 and 1440px. Map root client and scroll widths matched the rendered canvas at 320, 375, 768, 808, 1016 and 1256px respectively. The last grew to 1355px after collapsing the sidebar. Narrow draft widths were 465 and 492px before. No document overflow. Offscreen projected markers can extend beyond the viewport inside the clipped Mapbox layer during gestures. At 320px after recentering its internal extent reached 923px while the page, map root and canvas remained 320px.
- Tested mouse and emulated touch dragging, keyboard resizing, Escape and focus return, tablet drawers, mobile controls, paused and denied location, pan, recenter, marker activation, location notes, restricted markers, theme changes with a visible route, creation, edits, timestamps, list actions, attendee actions, Home and Profile maps. Used real Mapbox GL with intercepted styles and directions, simulated geolocation, socket callbacks and HTTP responses. Live tiles, accounts, GPS, physical touch and other browsers remain unverified.
- Production build passed with the existing chunk warning. Hangouts lint clean, including the drawer ref and all eight hook warnings. Full lint fell from 40 errors and 34 warnings to 39 errors and 26 warnings. Git whitespace passed. Stop before Phase 6d.

### Phase 6d — Hangouts complete (2026-12-24)

- Deleted the empty HangoutsMap.css and its import from HangoutsMap.jsx. Nine custom CSS files remain across the client, zero in Hangouts. Kept index.css intact. Hangouts uses Bootstrap 5.3.8 and Mapbox GL vendor CSS. No static inline styles remain. HangoutSheet.jsx calculates its height from measured snap bounds or active dragging. Mapbox controls runtime positioning.
- Removed @mui/material, @mui/icons-material, @mui/lab, @mui/x-date-pickers, @emotion/react and @emotion/styled from the client manifest and lockfile. No remaining application or configuration consumers. Retained Day.js 1.11.19 for HangoutModal and HangoutsMap, Mapbox GL, emoji-picker-react and Bootstrap's @popperjs/core 2.11.8 peer. Local legacy peer resolution initially dropped Popper. Standard peer resolution restored it. Isolated offline npm ci with strict peer checks and scripts disabled passed, as did npm ls --all. No retained versions changed.
- Before and after production builds passed with the existing large chunk warning. The saved JS and CSS assets retained their hashes and sizes. JS measured 3,431,346 bytes (920,899 gzip) and CSS 362,309 bytes (51,565 gzip). Full lint unchanged at 39 errors and 26 warnings, Hangouts clean. Git whitespace passed.
- Headless Chromium used the installed Mapbox GL renderer with controlled style, search, directions, location, session, API and socket fixtures. Light and dark at 320, 375, 768, 992, 1200 and 1440 px (720 px high) passed with and without draft pins. Document width matched each viewport. Map client, scroll and canvas widths matched at 320, 375, 768, 808, 1016 and 1256 px respectively, reaching 1355 px with the sidebar collapsed at 1440. No document or map viewport overflow. Offscreen projections stay clipped.
- Verified theme changes, keyboard pin activation, route toggling, drawer Tab/Escape and focus return, mouse dragging through all three sheet states and emulated touch. Repeated the map matrix without local stylesheets, hiding UniversalChat only in isolation because its unstyled image obstructs the map. Normal integration included the widget.
- Controlled tests passed for creation, editing, Manila midnight, US Pacific DST, unchanged timestamps, invalid dates, cancellation, retry and duplicate prevention. Covered nearby, joined and created lists, search, radius, joining, leaving, capacity, pending requests, approval, decline, removal, deletion, simulated updates, loading, empty, failure and location denial. Verified sharing and stopping, note visibility for members, removal on detail close and restricted visibility for nonmembers.
- Smoke checks passed for Home and Profile maps, AppShell account and notification menus, mobile navigation, UniversalChat open/close, authentication, Friends, Settings, Notifications and Search Results. Live accounts, backend authorization, socket delivery, real Mapbox services, GPS, physical touch devices and other browsers remain unverified. Leave chat styling and mobile chat deep links for Phase 7.

### Phase 7a — Chat sidebar migrated (2026-12-24)

- Split Phase 7 into 7a through 7f. Converted the full-page conversation sidebar, header, search, mode switcher and row actions with Bootstrap 5.3.8 and the centralized theme. Long names wrap, message previews truncate and missing or failed avatar images fall back to initials. The list has its own scroll area. Active, unread, online, pin, mute, request and call indicators remain available. Archive stays in memory for the lifetime of the sidebar, with no new persistence.
- Bootstrap owns header and row dropdown visibility. Vite exposed no window.bootstrap, so the previous close path could dispatch a synthetic toggle click. Both menus now use the existing bundled Dropdown instance. Popper positions the row menu outside the list's scroll clipping. React tracks the duration choices within the menu. Row selection and menu actions have separate buttons. The Bootstrap-styled group and delete dialogs use native dialog focus management. The delete confirmation now mounts at chat layout level so it opens from the narrow list, including cancellation and retry after a failed request.
- Retired 603 lines from ChatsPanel.css for sidebar panels and lists, headers and modes, list rows, avatars and indicators, search, menu and mute choices, and the create-group controls. ChatsPanel.css remains at 3,398 lines and both ChatsPanel and UniversalChat still import it. Keep shared column breakpoints, room, composer, settings and shared dialog rules, including global button and checkbox overrides for legacy consumers. Nine custom CSS files remain. No authored inline styles were added to the sidebar. Popper provides runtime positioning.
- Controlled Chromium fixtures passed at 320, 375, 768, 992, 1200 and 1440 px in both themes, plus 809, 810, 811, 989, 990 and 991 px. Expanded and collapsed AppShell sidebars passed at 992, 1200 and 1440 px. Document and sidebar list had no horizontal overflow with 64 rows and a 216-character unbroken name. Tested menus on narrow rows and at the bottom of a scrolled list, including keyboard arrows, Escape, outside dismissal and focus return. The existing 990–991 px gap between React's breakpoint and Bootstrap's lg breakpoint leaves the sidebar full-width there.
- Tested delayed loading, no search matches, empty Archive, populated Requests, conversation and user search, avatar initials, simulated message:new unread updates, selection and Back. Mock API checks covered direct and group creation, pin and unpin, mute duration and unmute, and delete cancellation, failure and retry. Archive and unarchive stayed local. Checked recorded request bodies and that row actions left the current conversation selected. Opened and closed a UniversalChat mini window on Settings at 1440 px with shared CSS active.
- Reproduced the Phase 7b issue at 375 px. On a fresh /app/chats/:chatId load, the list opens with the requested row selected. Selecting that row opens the room and Back returns to the list. Room navigation changes belong to 7b.
- Production build and Git whitespace checks passed. The existing bundle-size warning remains. Full ESLint stayed at 39 errors and 26 warnings. Individual findings were identical before and after. The three sidebar files are clean and ChatsPanel.jsx retains 10 errors and 9 warnings. Used mocked authentication, HTTP responses and socket callbacks. Live sessions, backend writes, physical devices and other browsers remain unverified.

### Phase 7b — Chat header and room navigation migrated (2026-12-24)

- Reproduced the original narrow deep-link issue at 375 px. A fresh detail URL highlighted the requested row and left the list open. The validated detail route now opens the room on direct entry, reload and navigation from other features. Mobile Back returns to /app/chats and focuses the previous conversation row if present. The base route stays on the list at narrow widths. Browser Back and Forward restore their corresponding route views.
- Resolve a route against both the refreshed conversations and incoming requests before displaying the room. Keep a loading state while the route resolves, and show unavailable or request errors without rendering the previous room. Initial message loads run in order, and the message region renders only messages for the resolved ID. Both /app/chats routes continue to suppress UniversalChat.
- The room header, column layout and Back controls use Bootstrap 5.3.8. Titles truncate visually and retain the full text and tooltip. The header has an initial fallback for missing or failed avatars, and online and muted labels. The existing direct call button uses the same call handler and its existing repeat-click protection. Chat settings, Find and Shared keep their existing entry points. The message list, composer, settings content and floating widget remain on their existing implementations.
- Retired 216 lines from ChatsPanel.css covering header, avatar, call/settings buttons, room shell, and column layout. The one-column boundary is 810 px and the desktop boundary now matches Bootstrap lg at 992 px, closing the 990–991 px gap from 7a. Both stylesheet imports remain. The file still has 3,182 lines for shared viewport height, message scrolling, composer, settings and legacy consumers. Nine custom CSS files remain.
- Mocked Chromium passed at 320, 375, 768, 992, 1200 and 1440 px in both themes, plus 809, 810, 811, 989, 990 and 991 px. Checked the expanded and collapsed desktop AppShell sidebar at 992, 1200 and 1440 px. A 242-character unbroken group title fit with labeled keyboard-accessible controls. The 56-message fixture scrolled inside the room without scrolling the document or overflowing horizontally.
- Checked cold loading, refresh, Search Results Message navigation, incoming requests, browser history, switching IDs, resizing, unknown and revoked IDs, delayed message loads and a mocked 403 for a listed conversation. Checked Tab, Enter, settings Back, Find and Shared. Intercepted the direct call popup and its call:start payload. Group calls are disabled by the current feature flag. Live calls, WebRTC media, backend permissions, live sockets, physical devices and other browsers remain unverified.
- Rechecked sidebar modes, search, unread updates, pin, mute, archive, delete, group and direct creation, and UniversalChat on Settings against controlled fixtures. Production build and Git whitespace checks passed. The existing large-chunk warning remains. ESLint moved from 39 errors and 26 warnings to 39 errors and 23 warnings, with three ChatsPanel hook dependency warnings removed and no new findings.

### Phase 7c — Message timeline and call logs migrated (2026-12-24)

- Full and floating timelines now share Bootstrap message rows, bubbles, group sender labels, avatars, timestamps, reply previews, attachment rendering, reaction counts and read receipts. Message actions stay visible and use React state and refs for outside dismissal, Escape and focus return. Full chat opens reaction details and unsend confirmation in native dialogs styled with Bootstrap. The existing image viewer can now open from the narrow room because it mounts outside the settings column.
- Replaced the old menu and jump selectors with element refs, message IDs and scoped React highlight state. Find switches back to the room for a result jump when the settings pane had replaced the room. Reply previews jump to originals already in the timeline. The existing message, reaction, receipt and call API and socket contracts remain in use.
- The shared timeline scroll hook follows new messages at the bottom, keeps the position while reading history and compensates when older rows are prepended. Pagination is guarded against duplicate calls and late responses from a different conversation. Both surfaces display older-history errors with a retry control. A minimized floating window restores its position.
- Retired 704 timeline lines from ChatsPanel.css and 121 from UniversalChat.css. Both files and their imports remain for the composer, settings, overlays and widget layout. Removed the 109-line CallLogMessage.css after the full and floating consumers passed without its import. Eight custom CSS files remain. Kept group-call CSS and media/signaling code for Phase 8.
- Controlled Chromium fixtures covered direct and group chats, sender initials, long URLs and multiline text, image preview, video and audio controls, file download, reaction details, Escape and focus, pending and seen indicators, reply and Find jumps, local deletion, unsend, call-log states and callback entry. Tested loading, empty and unavailable conversations, delayed pages, older-history retry and rapid conversation switches. Prepended history moved the visible anchor by about 0.3 px. A new message sent while reading history kept the same scroll position.
- Full chat passed light and dark at 320, 375, 768, 992, 1200 and 1440 px, and at 809, 810, 811, 989, 991 and 993 px around the layout boundaries. The timeline and document fit without horizontal scroll. Floating timelines passed at desktop widths where the launcher is available. At 320, 375, 768, 992 and 1200 px the existing launcher stays hidden. Phase 7a sidebar actions and Phase 7b route, Back, history and responsive regressions passed.
- Production build and Git whitespace checks passed. The existing chunk-size warning remains. ESLint moved from 39 errors and 23 warnings to 37 errors and 21 warnings, with four existing findings removed and no new findings. Browser tests used mocked session, HTTP, downloads, socket events and call popup. Live delivery, media playback, backend authorization, physical devices and other browsers remain unverified. Group call controls are disabled by the current feature flag.

### Phase 7d — Shared composer migrated (2026-12-24)

- Full and floating chat share Bootstrap composer controls, reply previews, voice controls, attachment previews and feedback. Audited ChatNotice consumers including room errors, call feedback, blocked and request states, and the request action bar. Retired 579 lines from ChatsPanel.css and 78 from UniversalChat.css. Both chat stylesheets and imports remain, along with index.css. Eight custom CSS files remain.
- Text grows to five measured lines and scrolls beyond that. Enter sends, Shift+Enter adds a line, and quick sends and replies retain their existing actions. Full chat supports mention selection by pointer or keyboard. Floating chat keeps plain text mentions. Emoji-picker-react follows the centralized theme, inserts at the current selection, and returns focus on Escape. Its vendor sizing props use full available width and a height capped at 40vh or 320 px. Bootstrap positions the picker above the composer.
- The only authored composer style mutation is the textarea height, measured from scrollHeight, line height, padding and borders. The waveform uses SVG rectangle height and vertical position attributes calculated from the analyser. The existing floating window position belongs to Phase 7f. A viewport ResizeObserver keeps the latest message visible at the bottom and preserves the reader's scroll position during composition.
- Enforced the three-file limit across each selection and paste, with a 10 MiB per-file ceiling. Successful files leave the draft individually, so failed uploads can be retried without resending the completed part of a batch. Floating chat now uses the existing file endpoint for documents and video, matching full chat. Text and voice failures retain their drafts. Kept the existing request fields and socket events.
- The voice draft owns the recording session, stream, interval, animation frame, audio context and preview URL. Cancellation detaches recorder callbacks before stopping. Late microphone permission resolves to a stopped stream after navigation. Room changes and window closure release previews, clear optimistic attachment URLs and prevent an earlier batch from continuing in the new room.
- Controlled Chromium fixtures passed at 320, 375, 768, 992, 1200 and 1440 px in both themes, plus 809, 810, 811, 989, 991 and 993 px. Floating chat was exercised at 1440 px, where its launcher is available. Verified all listed document extensions, video uploads, multipart chat IDs, cursor insertion, Escape, outside dismissal, focus return, multiline input, replies, limits, paste, long filenames, partial failure and retry, disabled states and conversation switches. The Phase 7c timeline regression passed.
- Simulated media covered denial, missing recorder support, waveform, timer, automatic stop at 60 seconds, manual stop, cancellation, preview playback invocation, send and retry. Checked pending permission, recording, upload and URL cleanup on navigation and close. Live microphone capture, audio decoding, real uploads and socket delivery remain unverified. Authentication, HTTP and browser media were mocked.
- Production build and Git whitespace checks passed. The existing chunk warning remains. Full ESLint moved from 37 errors and 21 warnings to 35 errors and 20 warnings. Removed two unused-variable errors and one recording cleanup dependency warning. No new findings.

### Phase 7e — Find, shared content and chat settings migrated (2026-12-24)

- Converted Find, Shared, accordion sections, settings, group membership and dialogs to Bootstrap 5.3.8. Find keeps the query within the room, clears on room changes and jumps to highlighted messages. Both Shared entry points use SharedTabs with active buttons and aria-pressed. Removed both indicator transforms. Media previews open by keyboard, and the file and link lists retain month grouping, links and downloads.
- SettingsControls.jsx shares the native TimelineDialog and Bootstrap dropdown behavior. Removed the .chat-mute-menu outside-click selector. Tested all six mute durations, unmute, Escape, outside dismissal and focus return. Settings saves use a pending guard and room ownership checks. A failed save retains the draft for retry. A delayed group load, file list, name save or mute failure cannot populate the next room.
- Retired 1,803 lines of settings, Find, Shared, preview, modal, membership, mute and related presentation rules from ChatsPanel.css. Its 96 remaining lines cover the viewport height, global form-check and primary button overrides, and historical chat-shortcuts rules. No current chat-shortcuts consumer surfaced. Audit those during 7f. Retained both ChatsPanel.css imports, UniversalChat.css and index.css. Eight custom CSS files remain. Settings use no authored inline styles. Photo cropping uses canvas coordinates, emoji sizing uses vendor props and Bootstrap positions menus at runtime.
- Controlled Chromium fixtures exercised direct, group and hangout chats in both themes at 320, 375, 768, 992, 1200 and 1440 px, including 809, 810, 811, 991 and 993 px. Checked settings and document widths, compact two-column mode, desktop sidebar states, mobile Back from settings to room to list, keyboard previews, download, empty and failed loads, and retries. Profile navigation, block and unblock, names, nicknames, emoji, photo crop, membership, approvals, admin changes and cancellation passed. Duplicate name submission produced one request per attempt.
- Compared role controls and outgoing requests with the existing server routes. Regular group members can rename and request additions. Admins can manage regular members and approve requests. Only the creator can demote another admin. Hangout chats restrict editing to admins, omit member additions and role changes, and prevent the creator from leaving. The disabled group-call flag hides the permission control. With the flag enabled in the fixture, creator and admin changes sent allowAnyoneCall and ordinary members could not submit.
- Sidebar menus, mobile deep links and history, long timeline scrolling, Find and reply jumps, composer and UniversalChat on a non-chat route passed regression checks. Authentication, HTTP, socket events and media were simulated. Live server authorization, real uploads, media playback, call signaling, socket delivery and physical touch devices remain unverified.
- Production build and Git whitespace checks passed. Vite still reports large chunks. Full ESLint moved from 35 errors and 20 warnings to 9 errors and 14 warnings. Compared individual findings by file, rule, severity and message. Removed unused declarations, stale hook dependencies, memoization and effect-state findings. No new findings.

### Phase 7f — Full and floating chats complete (2026-12-25)

- UniversalChat uses Bootstrap 5.3.8 for the launcher, unread badge, search, recent chats, friends, presence and windows. The fixed layer passes pointer events through outside controls. Flex columns replace expandedStyle and fixed offsets. Below 992 px one room expands at a time and the other open chats remain reachable through restore buttons. Resizing back restores desktop window state.
- AppShell now constrains chat routes to the viewport. Its header keeps its natural height and the remaining space holds the full-height ChatsPanel with independent scrolling. Removed the three imports and deleted ChatsPanel.css (96 remaining lines) and UniversalChat.css (504 lines). No remaining chat-shortcuts, btn-primary or retired chat selector consumers surfaced. Removing the global form-check-input rules restored the Bootstrap focus ring on Hangouts switches. Checked launcher contrast and keyboard focus in both themes.
- Six custom stylesheets remain under client/src. They are index.css, empty App.css, features/calls/pages/Call.css and features/calls/components/{callStyles,groupCallMessages,IncomingCallModal}.css. Keep index.css and the legacy theme mirror. Chat has no authored window offsets. The composer still measures textarea height and draws waveform bars from analyser values. Group photo cropping uses canvas coordinates. Bootstrap and vendor controls handle their own positioning.
- Controlled Chromium checks passed in light and dark at 320, 375, 768, 992, 1200 and 1440 px, including 809/810/811 and 991/992/993 px and both desktop sidebar states. With three windows open, the launcher was hidden at 1249 and 1250 and visible at 1251. The picker dismissed on narrowing. Tested ordering, duplicate prevention, fourth-chat eviction, minimize, restore, close, reopen, focus return, Escape, search, unread events, direct creation, call entry and full-chat navigation. At 320×300, Tab, Shift+Tab, Enter and pointer controls reached every window.
- Rechecked 7a sidebar actions, 7b deep links, Back and browser history, 7c timeline pagination, jumps and scroll restoration, 7d composer retries and media cleanup, and 7e Find, Shared, mute, privacy and group permissions. Full chat scrolled without moving the page even with legacy styles disabled. Both chat routes suppressed the widget. Navigating to full chat released simulated tracks, timers, preview URLs and listeners.
- The initial 7f browser run also passed Home, Profile and Hangouts map checks with local styles disabled and UniversalChat enabled. Hit tests confirmed the launcher image stayed within its control and unrelated clicks passed through. Authentication, HTTP, socket events, media, call entry and map services used fixtures. Live accounts, two-session delivery, real media, call signaling, production map services and physical devices remain unverified.
- Production build and git diff --check passed. Vite retains its warning for chunks over 500 kB after minification. Full ESLint still exits with 9 errors and 14 warnings. Individual findings matched Phase 7e by file, rule, severity and message. No new findings.

### Phase 8a — Incoming call dialog and ringtone lifecycle (2026-12-25)

- AppShell is the only consumer. IncomingCallModal now uses a native modal dialog with Bootstrap 5.3.8 utilities, a caller-specific accessible name, responsive wrapping and a fallback initial for missing or broken images. Accept and Decline remain explicit. Tab cycles within the dialog, Escape and backdrop clicks leave it ringing, and focus returns to the previous control or the mobile navigation opener. A pending action guard prevents duplicate responses.
- Scoped the looping /sounds/ringtone.mp3 audio to the call ID. Playback starts at volume 0.6 and retries on pointer or keyboard interaction until playback begins. Cleanup removes the listeners, pauses and rewinds the audio on replacement, termination or unmount. The group flag remains disabled in source. CallContext still handles busy responses, popup behavior, socket payloads and the 30-second outgoing timeout. Incoming expiry arrives through the matching call:end event.
- Verified both themes in Chromium at 320, 375, 768, 992, 1200 and 1440 px, including 320×300 with a long unbroken name. Checked image fallbacks, focus containment, dismissal guards, rapid actions, replacement, stale end events, remote decline, timeout and unmount. The UniversalChat picker and logout dialog retained their state and focus. The mobile drawer closed on arrival and reopened after dismissal. Also checked the full chat route.
- Controlled fixtures supplied authentication, HTTP, socket events, popup success and blocking, and autoplay rejection. Tested the disabled group path and enabled group labels, end, accept and decline with a browser-only feature flag override. Invoked the captured outgoing timeout callback. Chromium also decoded and played the actual bundled ringtone and rewound it on decline. Live signaling, real popup windows, audible device output, WebRTC and physical devices remain unverified.
- Removed the sole IncomingCallModal.css import and deleted its 77 lines after browser checks. Five custom CSS files remain under client/src. They are App.css, index.css, features/calls/pages/Call.css and features/calls/components/{callStyles,groupCallMessages}.css. No authored inline styles were added.
- Production build and git diff --check passed. Vite still warns about chunks above 500 kB. Full ESLint reports 9 errors and 14 warnings. Compared individual findings by file, rule, severity and message against Phase 7f with no changes.

### Phase 8b — Standalone call window migrated (2026-12-25)

- Converted the /call header, status, media alert, debug tools, grid, participant cards, menus and controls to Bootstrap 5.3.8. The flex layout scrolls the content above a persistent control bar. Long errors and debug snapshots leave End call reachable. A successful Retry media clears the stale alert. The existing media acquisition, signaling, CallContext and feature flag remain intact.
- Participant cards use responsive columns, 16:9 frames with object-fit-contain, avatar initials and labeled mic, camera and speaking indicators. Bootstrap dropdowns handle keyboard navigation, dismissal and focus return. Popper uses fixed positioning and viewport overflow prevention to keep group actions reachable at 320×300. No authored inline styles remain in the call UI. Popper generates placement at runtime.
- Audited all consumers. CallLayout was the only importer of callStyles.css. No importer of pages/Call.css was found. Removed both files and the callStyles.css import. Three custom CSS files remain under client/src. They are App.css, index.css and features/calls/components/groupCallMessages.css. GroupCallAdminMenu remains for 8c.
- Chromium checks passed in light and dark at 320, 375, 768, 992, 1200 and 1440 px, plus 320×300 and 980×720. Verified End call during ringing, connecting and connected states, disabled mic and camera before connection, long names and errors, Refresh, Copy and Clear Events. Checked ArrowDown, Escape, outside dismissal, focus restoration and profile navigation.
- Controlled browser streams verified local mute, autoplay, playsInline, camera and microphone toggles, speaking badges and remote audio-only and video views. Hiding a direct peer's video transferred playback to one audio element. Restoring it returned playback to one video element. Group video remained muted with separate audio for each peer. Checked camera and microphone denial and retry, socket reconnect, disconnect and end cleanup, participant mute and hide, and administrator actions with starter and non-admin restrictions.
- Regression checks covered incoming Accept and Decline, full and floating chat call entry, and return to chat. Fixtures supplied authentication, HTTP, signaling, peer connections, permission responses, popup and clipboard actions. Chromium used canvas and oscillator tracks. Group calls were enabled only in the fixture. Live WebRTC, physical devices, real popups and network recovery remain unverified.
- Production build and git diff --check passed. Vite still warns about chunks above 500 kB. Full ESLint reports 9 errors and 14 warnings. Each finding matched Phase 8a by file, rule, severity and message.

### Phase 8c — Group-call surfaces migrated and Phase 8 complete (2026-12-25)

- Converted GroupCallHeaderBanner, GroupOngoingCallMessage, GroupCallEndedMessage and GroupCallAdminMenu to Bootstrap 5.3.8. The header keeps the count and Join visible with long names. Message cards wrap names and retain participant summaries, ringing, timestamps and duration. Removed all four imports and deleted groupCallMessages.css after checking its consumers. Only App.css and index.css remain under client/src. Keep both and the legacy theme mirror for Phase 9.
- MessageItem applies live data only to the matching call ID. Other messages retain their own metadata. Full chat enables Join for the matching ongoing call. UniversalChat uses the same renderer with message metadata and no join handler, so its Join control stays disabled. Direct call logs retain their existing actions.
- The standalone admin controls wrap beside the status and debug actions. Only active group admins see them. The muted-user list clears a selection when the user unmutes or leaves. Returning users require a fresh selection. Ask unmute checks current eligibility before submission. Pending actions disable the controls. Existing server checks and socket payloads remain intact.
- Chromium fixtures passed in light and dark at 320, 375, 768, 992, 1200 and 1440 px, plus 320×300 and 980×720. Checked long names, keyboard focus, disabled controls, empty muted lists, failed and successful admin actions, and no stale requests. Simulated start, rejection, participant changes, join, end and removal. Verified message summaries in floating chat at 1440 px in both themes.
- Rechecked incoming Accept and Decline, direct logs, full and floating timeline scrolling, standalone media controls, cleanup and return to chat. The application flag remains false. Verified the disabled path and enabled groups only in the browser fixture. Authentication, HTTP, socket events and acknowledgements, peer connections, media tracks and popups were simulated. Live signaling, server authorization, physical devices, WebRTC and real popups remain unverified.
- Production build and git diff --check passed. Vite still warns about chunks above 500 kB. Full ESLint reports 9 errors and 14 warnings. All individual findings matched the Phase 8b baseline by file, rule, severity and message.

### Phase 9 — Bootstrap migration complete (2026-12-25)

- Captured the Phase 8c baseline and final Chromium screenshots in both themes at 320×640 and 1440×800. The 28 pairs cover Landing, Login, Home, Settings, Hangouts, a chat room and the standalone call window. Local captures are in the temporary linqly-bootstrap-1223 directory under 9-before-* and 9-after-*. The final screens use system fonts, stock Bootstrap spacing, borders, cards, links, scrollbars, form focus and dropdown states. Chat actions have visible borders. The viewport-sized shell still keeps chat and call scrolling independent.
- Removed the index.css import and deleted index.css and the empty, unused App.css. The source inventory contains zero application CSS, SCSS, Sass or Less files. The root height reset, custom fonts and tokens, smooth scrolling, global image and link resets, card and button defaults, focus overrides, scrollbar styles and reduced-motion override are retired. Bootstrap utilities now provide sizing, contrast and keyboard focus. Settings uses immediate privacy-section scrolling when reduced motion is requested.
- The theme module reads and writes data-bs-theme only. No legacy theme readers or stylesheet imports remain. Verified linqly.theme on direct entry, refresh, invalid saved values, switching and storage denial. Guarded the call provider and sidebar preference reads so blocked storage cannot prevent startup. Verified Home, Profile and Hangouts map style changes with mocked style responses. GROUP_CALLS_ENABLED remains false.
- Bootstrap 5.3.8 CSS and JS load once. Dropdown consumers share the same bundle module. Consolidated Mapbox GL vendor CSS into main.jsx. The production bundle contains one Bootstrap root and one JS version marker. Mapbox supplies canvas, marker and control styling and coordinates. Bootstrap and Popper calculate dropdown placement and overlay behavior. emoji-picker-react supplies picker styles with full-width sizing and height caps of min(40vh, 320px) for the composer and min(45vh, 360px) for group settings. Day.js and the existing dependency lockfile remain in use.
- HangoutSheet measures the map container and visual viewport for collapsed, intermediate and expanded heights. Dragging follows pointer movement and leaves space for map controls. MessageComposer measures scrollHeight, line height, padding and borders to grow with wrapped text up to five lines. Voice waveform SVG bars use analyser amplitudes. Avatar and group photo crops use canvas coordinates for pan, zoom and export. Intrinsic image and SVG dimensions size avatars and icons. These calculations serve interactive content and media.
- All 16 routes passed the Chromium layout matrix in both themes at 320, 375, 768, 992, 1200 and 1440 px, 320×300, 980×720 and widths around 810, 992 and 1250 px. No document or main horizontal overflow surfaced. Public coverage included /, /login, /register, /forgot-password and /reset-password with fixture parameters. Verified form validation, recovery links and protected redirects. Authenticated coverage included /app, /app/search, /app/notifications, /app/settings, /app/friends, /app/profile and /app/profile/:username. Checked the profile redirect, dropdowns, dialogs, settings saves, avatar crop, notification actions, mobile navigation and long content.
- On /app/map, checked canvas sizing, draft pins, marker interaction, drawer focus, sheet dragging and restricted locations. On /app/chats and /app/chats/:chatId, checked deep links, Back, history, independent scrolling, sidebar actions, timeline pagination, composer, Find, Shared and group settings. UniversalChat hid at 1250 px and appeared at 1251 px. Three open windows remained accessible after resizing, including keyboard and pointer access at 320×300. On /call, checked incoming responses, participant menus, media handoff, debug tools, persistent End call and return to chat.
- Corrected low hover contrast and missing keyboard rings on plain buttons. The sampled secondary control measured 15.4:1 in light mode and 11.8:1 in dark mode after the change. The final checks found no unresolved layout regressions. Browser tests used controlled authentication, HTTP, socket, location, map service, media, peer connection and popup fixtures. Live backend authorization, real-time delivery, WebRTC, physical devices, production map services and other browsers remain unverified.
- Production build and git diff --check passed. Vite retains the warning for chunks over 500 kB. CSS changed from 276.93 to 269.52 kB and gzip from 38.24 to 36.27 kB. JavaScript changed from 3,421.28 to 3,423.75 kB and gzip from 919.87 to 920.00 kB. Full ESLint still exits with 9 errors and 14 warnings. Compared each finding by file, rule, severity and message. Three CallContext warnings moved from line 424 to 428 with the storage guard. No new findings.
- Remaining errors cover Register effect state, CallContext and AuthContext exports, FindMessageOverlay render purity, useChatsData memoization, useReadReceipts unused input, two ChatsPanel optional chains and an empty chatSettings catch. Remaining warnings concern hook dependencies in CallContext, AuthContext, UniversalChat, useChatSocketEvents, useChatsData, useMessagesData and ChatsPanel.

Append an entry after each slice using this template.

| Field | Entry |
| --- | --- |
| Date, phase, and status | |
| Branch and revision, if available | |
| Components changed and CSS removed | |
| Build, lint, and browser results | |
| Viewports, themes, and flows tested | |
| Exceptions, visible differences, or blockers | |
| Remaining checks and next action | |
