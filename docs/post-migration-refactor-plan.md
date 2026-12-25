# Linqly Post-Migration Internal Refactor Plan

**Status:** Drafted for implementation planning only

## Purpose

Define the next-stage, behavior-preserving internal refactor roadmap after the completed file-structure migration. This document is the single source of truth for phased code-quality refactors that improve maintainability and readability without changing runtime contracts.

## Refactor Strategy Summary

- Use an extract-first, simplify-next approach before touching high-coupling runtime flows.
- Keep all user-visible behavior and all API/socket contracts exactly the same.
- Run refactors in small, gated phases with explicit exit criteria.
- Prefer adding focused files (helpers/hooks/services) over moving files again.
- Defer the highest-risk areas (`chats`, `calls`, `realtime`) until lower-risk foundations are complete.
- Use one phase per PR/commit with rollback-ready scope.

## Global Invariants

- Frontend route paths must not change.
- Backend mount prefixes must not change:
  - `/auth`
  - `/users`
  - `/friends`
  - `/notifications`
  - `/message-requests`
  - `/chats`
  - `/messages`
  - `/hangouts`
  - `/health`
- Socket event names and payload contracts must remain unchanged.
- Auth/session behavior must remain unchanged.
- Request and response payload shapes must remain unchanged.
- User-facing behavior must remain unchanged during all refactor phases.

## Refactor Principles

- Contract-first: preserve external interfaces before internal cleanup.
- Pure extraction first: isolate pure helpers/utilities before splitting side-effect-heavy flows.
- Small, reversible slices: each phase should be independently rollback-safe.
- No file-structure migration in this plan: refactor internals within the migrated structure.
- High-coupling code last: defer realtime, WebRTC, and monolith route/page decomposition until guardrails are in place.
- Verify before advance: no phase advancement without passing its verification checklist.
- Keep diff intent narrow: one phase should solve one maintainability problem cluster.

## Non-goals

- No route redesign.
- No API redesign.
- No socket protocol redesign.
- No auth/session redesign.
- No UI redesign or product behavior changes.
- No file/folder migration repeat.
- No framework or database architecture rewrite.

## Current Structure Snapshot (Post-Migration)

### Frontend feature modules

- `client/src/features/auth`
- `client/src/features/calls`
- `client/src/features/chats`
- `client/src/features/friends`
- `client/src/features/hangouts`
- `client/src/features/home`
- `client/src/features/notifications`
- `client/src/features/profile`
- `client/src/features/search`
- `client/src/features/settings`
- App-level shell: `client/src/app/layout`
- Shared platform: `client/src/shared`

### Backend modules

- `server/src/modules/auth`
- `server/src/modules/users`
- `server/src/modules/friends`
- `server/src/modules/notifications`
- `server/src/modules/messageRequests`
- `server/src/modules/chats`
- `server/src/modules/messages`
- `server/src/modules/hangouts`
- App/runtime: `server/src/app`
- Shared: `server/src/shared`
- Realtime: `server/src/realtime`

### Known large files (refactor candidates)

Frontend:

- `client/src/features/chats/pages/ChatsPanel.jsx`
- `client/src/features/hangouts/pages/HangoutsMap.jsx`
- `client/src/features/profile/pages/Profile.jsx`
- `client/src/features/calls/pages/Call.jsx`
- `client/src/features/chats/components/universal/UniversalChat.jsx`
- `client/src/features/notifications/hooks/useNotificationsDropdownData.js`
- `client/src/app/layout/HeaderBar.jsx`
- `client/src/features/calls/store/CallContext.jsx`

Backend:

- `server/src/modules/chats/chats.routes.js`
- `server/src/modules/messages/messages.routes.js`
- `server/src/modules/hangouts/hangouts.routes.js`
- `server/src/app/server.js`

## Detailed Phases

## Phase 1: Frontend Shared Pure Helper Consolidation

- **Objective:** Extract duplicated pure frontend helpers into shared utilities.
- **Scope:** Frontend-only, low-risk extraction.
- **Exact files/folders involved:**
  - Sources to normalize:
    - `client/src/features/chats/pages/ChatsPanel.jsx`
    - `client/src/features/chats/components/universal/UniversalChat.jsx`
    - `client/src/features/friends/pages/Friends.jsx`
    - `client/src/features/search/pages/SearchResults.jsx`
    - `client/src/features/calls/store/CallContext.jsx`
    - `client/src/features/hangouts/pages/HangoutsMap.jsx`
    - `client/src/features/profile/pages/Profile.jsx`
    - `client/src/features/notifications/hooks/useNotificationsDropdownData.js`
    - `client/src/features/home/pages/Home.jsx`
  - Destination utility area:
    - `client/src/shared/lib/*`
- **Why this phase exists:** Duplicate helper logic (avatar URL resolution, date/time formatting, distance labels, hangout closed-state checks) increases drift and inconsistency risk.
- **What should be extracted / separated / simplified:**
  - Avatar URL resolvers.
  - Time/date formatting utilities.
  - Hangout closed-state predicates.
  - Small string/initial formatting helpers where duplicated.
- **What must remain unchanged:** Component rendering output, formatting semantics, route behavior, notification timing semantics.
- **Dependencies on earlier phases:** None.
- **Risk level:** Low.
- **Why this phase is placed in this order:** Highest impact with lowest runtime risk; creates reusable primitives for later decomposition phases.
- **Rollback plan:** Revert helper imports and new shared utility files in one commit.
- **Verification checklist:**
  - Frontend build passes.
  - Smoke routes: `/`, `/login`, `/app`, `/app/chats`, `/app/map`, `/app/profile/:username`.
  - Avatar rendering and date formatting appear unchanged.
- **Exit criteria before moving to the next phase:** No visual/behavior diffs in helper-consumer screens.

## Phase 2: Backend Shared Foundation Utility Consolidation

- **Objective:** Consolidate duplicated backend utility patterns used by multiple modules.
- **Scope:** Backend-only, low-to-medium risk.
- **Exact files/folders involved:**
  - `server/src/modules/users/users.routes.js`
  - `server/src/modules/friends/friends.routes.js`
  - `server/src/modules/hangouts/hangouts.routes.js`
  - `server/src/modules/chats/chats.routes.js`
  - `server/src/modules/messages/messages.routes.js`
  - `server/src/modules/messageRequests/messageRequests.routes.js`
  - `server/src/app/server.js`
  - Destination shared utilities:
    - `server/src/shared/utils/*`
    - `server/src/shared/security/*` (if validator helpers are shared)
- **Why this phase exists:** Repeated helpers (`emitToUser`, friend-id fetching patterns, ObjectId validation patterns, response error formatting patterns) increase maintenance cost and bug surface.
- **What should be extracted / separated / simplified:**
  - Shared ObjectId validation helper utilities.
  - Shared request guard helpers.
  - Shared friend-id lookup helper.
  - Shared emit wrapper(s) where semantics are identical.
  - Shared standardized error-response helper for duplicated patterns.
- **What must remain unchanged:** Route logic outcomes, status codes, payload shape, socket event names/payloads.
- **Dependencies on earlier phases:** None.
- **Risk level:** Low to Medium.
- **Why this phase is placed in this order:** De-risks route decompositions by first stabilizing common primitives.
- **Rollback plan:** Revert shared helper introductions and restore inline logic usage.
- **Verification checklist:**
  - Backend boots.
  - `/health` responds.
  - Baseline auth/user/friends endpoints return unchanged status/payloads for same inputs.
- **Exit criteria before moving to the next phase:** No route-level regressions and unchanged error/status behavior on sampled invalid inputs.

## Phase 3: Notifications Data Layer Decomposition

- **Objective:** Split notifications hook internals into focused units while preserving API contract to consumers.
- **Scope:** Frontend-only.
- **Exact files/folders involved:**
  - `client/src/features/notifications/hooks/useNotificationsDropdownData.js`
  - `client/src/features/notifications/components/NotificationsList.jsx`
  - Candidate additions under:
    - `client/src/features/notifications/hooks/*`
    - `client/src/features/notifications/lib/*`
- **Why this phase exists:** The hook currently mixes normalization, local sync bus, banner lifecycle, socket side effects, and action orchestration.
- **What should be extracted / separated / simplified:**
  - Notification normalization and message text mapping.
  - Local read/hide synchronization store.
  - Banner state lifecycle management.
  - Action handlers for friend/hangout/group-call specific notification actions.
- **What must remain unchanged:** Notification list ordering, unread counts, banner timing, click-action behavior.
- **Dependencies on earlier phases:** Phase 1 helper consolidation.
- **Risk level:** Medium.
- **Why this phase is placed in this order:** Reduces one cross-cutting hotspot before touching `HeaderBar`.
- **Rollback plan:** Revert decomposition and restore single-hook implementation.
- **Verification checklist:**
  - Frontend build passes.
  - Notification dropdown opens/closes correctly.
  - Read/mark-all/clear behaviors unchanged.
  - Notification-driven navigation/actions unchanged.
- **Exit criteria before moving to the next phase:** `HeaderBar` consumes the hook without behavior differences.

## Phase 4: HeaderBar Composition Refactor

- **Objective:** Decompose `HeaderBar` into focused internal hooks/components without changing behavior.
- **Scope:** Frontend-only.
- **Exact files/folders involved:**
  - `client/src/app/layout/HeaderBar.jsx`
  - Candidate additions under:
    - `client/src/app/layout/hooks/*`
    - `client/src/app/layout/components/*`
- **Why this phase exists:** `HeaderBar` currently handles route title mapping, user search, notification overlay control, theme persistence, logout flow, and portal logic.
- **What should be extracted / separated / simplified:**
  - Search state and recent-search storage handling.
  - Theme toggle state/persistence.
  - Notification dropdown controller wiring.
  - Logout confirmation flow logic.
- **What must remain unchanged:** Header visuals, interactions, keyboard behavior, theme behavior, notification behavior.
- **Dependencies on earlier phases:** Phase 3.
- **Risk level:** Medium.
- **Why this phase is placed in this order:** Builds on stabilized notifications hook internals.
- **Rollback plan:** Revert `HeaderBar` decomposition in one commit.
- **Verification checklist:**
  - `/app` shell renders correctly.
  - Search dropdown and profile navigation unchanged.
  - Notifications dropdown/banners unchanged.
  - Theme toggle and logout flow unchanged.
- **Exit criteria before moving to the next phase:** Header-related UX parity confirmed.

## Phase 5: Profile Page Internal Decomposition

- **Objective:** Reduce `Profile.jsx` complexity by isolating data loading, privacy logic, and action handlers.
- **Scope:** Frontend-only.
- **Exact files/folders involved:**
  - `client/src/features/profile/pages/Profile.jsx`
  - `client/src/features/profile/components/*`
  - Candidate additions under:
    - `client/src/features/profile/hooks/*`
    - `client/src/features/profile/lib/*`
    - `client/src/features/profile/services/*`
- **Why this phase exists:** Profile page mixes data fetching, privacy policy logic, friend actions, hangout actions, modal state, and map preview behavior.
- **What should be extracted / separated / simplified:**
  - Profile data loader hook.
  - Privacy rules helpers and visibility selectors.
  - Friend/hangout action command handlers.
  - Modal state controllers.
- **What must remain unchanged:** `/app/profile/:username` behavior, own-vs-other profile behavior, privacy gating, avatar upload and edit flows.
- **Dependencies on earlier phases:** Phase 1 helper consolidation.
- **Risk level:** High.
- **Why this phase is placed in this order:** High-value maintainability gain before touching larger realtime-heavy surfaces.
- **Rollback plan:** Revert extracted hooks/services and restore in-page logic.
- **Verification checklist:**
  - Own profile and external profile loads unchanged.
  - Privacy edits and profile edits unchanged.
  - Avatar upload unchanged.
  - Friend action buttons unchanged.
- **Exit criteria before moving to the next phase:** End-to-end profile flows match baseline.

## Phase 6: Hangouts Map Internal Decomposition

- **Objective:** Split map page responsibilities into cohesive hooks/services.
- **Scope:** Frontend-only.
- **Exact files/folders involved:**
  - `client/src/features/hangouts/pages/HangoutsMap.jsx`
  - `client/src/features/hangouts/components/*`
  - Candidate additions under:
    - `client/src/features/hangouts/hooks/*`
    - `client/src/features/hangouts/lib/*`
    - `client/src/features/hangouts/services/*`
- **Why this phase exists:** `HangoutsMap.jsx` combines map lifecycle, marker rendering, search, geolocation, feed logic, location sharing, and panel UI state.
- **What should be extracted / separated / simplified:**
  - Mapbox lifecycle hook.
  - Marker rendering utilities.
  - Feed/data orchestration hook.
  - Location-sharing controller.
  - Mobile drawer state controller.
- **What must remain unchanged:** `/app/map` route behavior, map interaction behavior, hangout CRUD/join/leave/location-share behavior.
- **Dependencies on earlier phases:** Phase 1 and Phase 2.
- **Risk level:** High.
- **Why this phase is placed in this order:** Large frontend hotspot but less coupled than chats/calls realtime internals.
- **Rollback plan:** Revert extracted hooks/services and keep monolithic page.
- **Verification checklist:**
  - Map loads and centers correctly.
  - Feed/within-radius lists unchanged.
  - Create/edit/join/leave/location-share flows unchanged.
- **Exit criteria before moving to the next phase:** Map behavior parity confirmed.

## Phase 7: Backend Hangouts Route Decomposition

- **Objective:** Decompose hangout route internals into service/helper modules without changing endpoints.
- **Scope:** Backend-only.
- **Exact files/folders involved:**
  - `server/src/modules/hangouts/hangouts.routes.js`
  - Candidate additions under:
    - `server/src/modules/hangouts/services/*`
    - `server/src/modules/hangouts/lib/*`
- **Why this phase exists:** `hangouts.routes.js` is large and mixes validation, query shaping, join/attendee logic, and event side effects.
- **What should be extracted / separated / simplified:**
  - Feed query/build helpers.
  - Join/leave/attendee status mutation services.
  - Location-share update handlers.
- **What must remain unchanged:** `/hangouts` prefix behavior, payload shapes, event emission behavior.
- **Dependencies on earlier phases:** Phase 2.
- **Risk level:** High.
- **Why this phase is placed in this order:** Prepares backend domain decomposition before messages/chats monoliths.
- **Rollback plan:** Revert service extraction and restore route-inline logic.
- **Verification checklist:**
  - `/hangouts/feed`, `/hangouts/mine`, create/update/join/leave/share-location unchanged.
  - No status/payload contract drift.
- **Exit criteria before moving to the next phase:** Hangout endpoint parity confirmed.

## Phase 8: Backend Messages Route Decomposition

- **Objective:** Split `messages.routes.js` responsibilities into focused modules.
- **Scope:** Backend-only.
- **Exact files/folders involved:**
  - `server/src/modules/messages/messages.routes.js`
  - `server/src/shared/utils/messageRequests.js`
  - Candidate additions under:
    - `server/src/modules/messages/services/*`
    - `server/src/modules/messages/lib/*`
- **Why this phase exists:** Messages route file mixes access policy checks, CRUD, uploads, link extraction, streaming downloads, and side effects.
- **What should be extracted / separated / simplified:**
  - Access/policy guards.
  - Attachment upload handlers.
  - Download/stream response utilities.
  - Reaction and deletion handlers.
- **What must remain unchanged:** `/messages` route behavior, payload shapes, upload behavior, reaction/delete semantics.
- **Dependencies on earlier phases:** Phase 2.
- **Risk level:** High.
- **Why this phase is placed in this order:** High-risk but bounded domain compared with `chats.routes.js`.
- **Rollback plan:** Revert modularization and restore original route internals.
- **Verification checklist:**
  - List/send/react/unreact/delete flows unchanged.
  - Image/file/voice uploads unchanged.
  - Download behavior unchanged.
- **Exit criteria before moving to the next phase:** Full messages flow parity confirmed.

## Phase 9: Backend Chats Route Decomposition

- **Objective:** Decompose `chats.routes.js` into services while preserving contract.
- **Scope:** Backend-only.
- **Exact files/folders involved:**
  - `server/src/modules/chats/chats.routes.js`
  - Candidate additions under:
    - `server/src/modules/chats/services/*`
    - `server/src/modules/chats/lib/*`
- **Why this phase exists:** Largest backend route monolith with broad responsibilities and many side effects.
- **What should be extracted / separated / simplified:**
  - Direct/group chat creation/reuse services.
  - Membership/admin/join-request services.
  - Chat settings and state mutation handlers.
  - Shared emit and notification trigger wrappers.
- **What must remain unchanged:** `/chats` endpoints, response payloads, permission behavior, socket side effects.
- **Dependencies on earlier phases:** Phase 2 and Phase 8.
- **Risk level:** Very High.
- **Why this phase is placed in this order:** Delayed until shared utilities and messages-domain patterns are stabilized.
- **Rollback plan:** Revert service splits as one protected rollback unit.
- **Verification checklist:**
  - Direct/group lifecycle unchanged.
  - Member/admin/join-request operations unchanged.
  - Chat settings and removals unchanged.
- **Exit criteria before moving to the next phase:** Chats endpoint and side-effect parity confirmed.

## Phase 10: Backend Realtime Orchestration Split

- **Objective:** Break down `server/src/app/server.js` internals into `realtime` modules while preserving runtime behavior.
- **Scope:** Backend-only, very high-risk.
- **Exact files/folders involved:**
  - `server/src/app/server.js`
  - `server/src/realtime/index.js`
  - `server/src/realtime/events/*`
  - `server/src/realtime/state/*`
- **Why this phase exists:** `server.js` combines bootstrapping, online presence, call lifecycles, group-call lifecycles, and socket event registration.
- **What should be extracted / separated / simplified:**
  - Presence event handling module.
  - Direct call signaling module.
  - Group call signaling module.
  - Disconnect cleanup and shared session state module.
- **What must remain unchanged:** NPM script entry behavior, connection lifecycle, socket event names/payloads, call/group-call behavior.
- **Dependencies on earlier phases:** Phase 2 and Phase 9.
- **Risk level:** Very High.
- **Why this phase is placed in this order:** Highest backend runtime sensitivity; must be late.
- **Rollback plan:** Revert orchestration split as one atomic rollback.
- **Verification checklist:**
  - Backend boots and `/health` responds.
  - Presence updates unchanged.
  - Typing/read receipt events unchanged.
  - Direct/group call flows unchanged.
- **Exit criteria before moving to the next phase:** Realtime parity validated across core events.

## Phase 11: Calls Domain Internal Decomposition

- **Objective:** Decompose call stack internals (`Call.jsx` + `CallContext.jsx`) into safer layers.
- **Scope:** Frontend-only, very high-risk.
- **Exact files/folders involved:**
  - `client/src/features/calls/pages/Call.jsx`
  - `client/src/features/calls/store/CallContext.jsx`
  - `client/src/features/calls/components/*`
  - Candidate additions under:
    - `client/src/features/calls/hooks/*`
    - `client/src/features/calls/lib/*`
    - `client/src/features/calls/services/*`
- **Why this phase exists:** Direct-call and group-call signaling, media management, and debug/session logic are tightly coupled.
- **What should be extracted / separated / simplified:**
  - WebRTC peer management hook(s).
  - Socket signaling adapter.
  - Media track/state controller.
  - Call session persistence/recovery utility.
- **What must remain unchanged:** `/call` behavior, direct/group call semantics, modal flow, control behavior.
- **Dependencies on earlier phases:** Phase 1 and Phase 10.
- **Risk level:** Very High.
- **Why this phase is placed in this order:** Requires stable realtime backend and shared helpers first.
- **Rollback plan:** Revert calls-domain extraction in one rollback commit.
- **Verification checklist:**
  - Direct call start/accept/end unchanged.
  - Group call join/leave/mute/remove behavior unchanged.
  - Incoming/outgoing modal behavior unchanged.
- **Exit criteria before moving to the next phase:** Calls behavior parity confirmed in manual E2E scenarios.

## Phase 12: Chats Page Decomposition (Primary Monolith)

- **Objective:** Reduce `ChatsPanel.jsx` by extracting orchestrators and subdomain controllers.
- **Scope:** Frontend-only, very high-risk.
- **Exact files/folders involved:**
  - `client/src/features/chats/pages/ChatsPanel.jsx`
  - `client/src/features/chats/hooks/chats/*`
  - `client/src/features/chats/components/chats/*`
  - `client/src/features/chats/components/chats/room/*`
  - `client/src/features/chats/store/chatsStore.js`
  - Candidate additions under:
    - `client/src/features/chats/hooks/internal/*`
    - `client/src/features/chats/lib/*`
    - `client/src/features/chats/services/*`
- **Why this phase exists:** Biggest frontend monolith with heavy state/event orchestration and mixed UI/domain responsibilities.
- **What should be extracted / separated / simplified:**
  - Chat selection/navigation controller.
  - Message action handlers (send/reply/react/delete/download).
  - Typing/read-receipt controller.
  - Group management controller.
  - UI-only modal/view state slices.
- **What must remain unchanged:** `/app/chats` and `/app/chats/:chatId` flows, message behavior, read receipts, typing behavior, reactions, attachments.
- **Dependencies on earlier phases:** Phase 1, Phase 11.
- **Risk level:** Very High.
- **Why this phase is placed in this order:** Highest frontend complexity; must follow calls/realtime stabilization.
- **Rollback plan:** Revert extracted orchestrators and restore monolithic page implementation.
- **Verification checklist:**
  - Chat list/open/send/edit/reply/react/delete/download unchanged.
  - Group settings/member/admin flows unchanged.
  - Typing/read indicators and realtime updates unchanged.
- **Exit criteria before moving to the next phase:** Chats route behavior parity confirmed across core and edge flows.

## Phase 13: Universal Chat Component Decomposition

- **Objective:** Split `UniversalChat.jsx` into composable units and shared adapters.
- **Scope:** Frontend-only, high-risk.
- **Exact files/folders involved:**
  - `client/src/features/chats/components/universal/UniversalChat.jsx`
  - Candidate additions under:
    - `client/src/features/chats/components/universal/*`
    - `client/src/features/chats/hooks/universal/*`
    - `client/src/features/chats/lib/universal/*`
- **Why this phase exists:** Large multi-use component mixes layout, list orchestration, actions, and call/chat integration.
- **What should be extracted / separated / simplified:**
  - Data adapter layer from UI rendering.
  - Shared chat-row and interaction components.
  - Universal-specific controller hook.
- **What must remain unchanged:** Universal chat behavior wherever used, route entry behavior, interaction semantics.
- **Dependencies on earlier phases:** Phase 12.
- **Risk level:** High.
- **Why this phase is placed in this order:** Safe only after main chats-domain controllers are stabilized.
- **Rollback plan:** Revert universal decomposition and restore single component.
- **Verification checklist:**
  - All entry points using universal chat behave the same.
  - Message and navigation interactions unchanged.
- **Exit criteria before moving to the next phase:** Universal chat parity confirmed.

## Phase 14: Final Internal Cleanup and Hardening

- **Objective:** Remove leftover duplication and enforce maintainability constraints after high-risk refactors stabilize.
- **Scope:** Frontend + Backend.
- **Exact files/folders involved:**
  - `client/src/features/*`
  - `client/src/shared/*`
  - `server/src/modules/*`
  - `server/src/shared/*`
  - `server/src/realtime/*`
  - `docs/*` (refactor notes and final status)
- **Why this phase exists:** Consolidate remaining internal debt only after behavior parity is already proven.
- **What should be extracted / separated / simplified:**
  - Remaining duplicated literals/constants.
  - Remaining duplicated small helper blocks.
  - Dead internal branches proven unused.
- **What must remain unchanged:** All route, API, socket, and UX behavior contracts.
- **Dependencies on earlier phases:** Phases 1 through 13.
- **Risk level:** Medium.
- **Why this phase is placed in this order:** Cleanup should happen after stabilization, not before.
- **Rollback plan:** Revert cleanup commits selectively by sub-scope.
- **Verification checklist:**
  - Full frontend and backend regression checklist passes.
  - No contract diffs detected.
  - No unresolved imports or dead references.
- **Exit criteria before moving to the next phase:** Final sign-off that maintainability gains are achieved with no behavior drift.

## Recommended Exact Order of Execution

1. Phase 1: Frontend Shared Pure Helper Consolidation
2. Phase 2: Backend Shared Foundation Utility Consolidation
3. Phase 3: Notifications Data Layer Decomposition
4. Phase 4: HeaderBar Composition Refactor
5. Phase 5: Profile Page Internal Decomposition
6. Phase 6: Hangouts Map Internal Decomposition
7. Phase 7: Backend Hangouts Route Decomposition
8. Phase 8: Backend Messages Route Decomposition
9. Phase 9: Backend Chats Route Decomposition
10. Phase 10: Backend Realtime Orchestration Split
11. Phase 11: Calls Domain Internal Decomposition
12. Phase 12: Chats Page Decomposition (Primary Monolith)
13. Phase 13: Universal Chat Component Decomposition
14. Phase 14: Final Internal Cleanup and Hardening

## Phase Tracking

| Phase | Name | Risk | Status |
|------|------|------|------|
| 1 | Frontend Shared Pure Helper Consolidation | Low | Not Started |
| 2 | Backend Shared Foundation Utility Consolidation | Low-Medium | Not Started |
| 3 | Notifications Data Layer Decomposition | Medium | Not Started |
| 4 | HeaderBar Composition Refactor | Medium | Not Started |
| 5 | Profile Page Internal Decomposition | High | Not Started |
| 6 | Hangouts Map Internal Decomposition | High | Not Started |
| 7 | Backend Hangouts Route Decomposition | High | Not Started |
| 8 | Backend Messages Route Decomposition | High | Not Started |
| 9 | Backend Chats Route Decomposition | Very High | Not Started |
| 10 | Backend Realtime Orchestration Split | Very High | Not Started |
| 11 | Calls Domain Internal Decomposition | Very High | Not Started |
| 12 | Chats Page Decomposition | Very High | Not Started |
| 13 | Universal Chat Component Decomposition | High | Not Started |
| 14 | Final Internal Cleanup and Hardening | Medium | Not Started |


## Lowest-Risk Refactors First

- Phase 1 helper consolidation in `client/src/shared/lib`.
- Phase 2 shared backend utilities in `server/src/shared/*`.
- Early extraction should only target pure/stateless logic and duplicated primitives.

## Highest-Risk Areas to Delay

- `client/src/features/chats/pages/ChatsPanel.jsx`
- `client/src/features/chats/components/universal/UniversalChat.jsx`
- `client/src/features/calls/pages/Call.jsx`
- `client/src/features/calls/store/CallContext.jsx`
- `server/src/modules/chats/chats.routes.js`
- `server/src/modules/messages/messages.routes.js`
- `server/src/app/server.js` realtime orchestration

## Final Regression Checklist

Frontend:

- Routes still work unchanged:
  - `/`
  - `/login`
  - `/register`
  - `/forgot-password`
  - `/reset-password`
  - `/app`
  - `/app/chats`
  - `/app/chats/:chatId`
  - `/app/map`
  - `/app/profile/:username`
  - `/app/friends`
  - `/app/search`
  - `/app/notifications`
  - `/app/settings`
  - `/call`
- Auth flow unchanged (login/register/refresh/logout/me).
- Chats/messages/realtime flow unchanged.
- Calls flow unchanged (direct and group).
- Hangouts flow unchanged (create/feed/join/leave/share-location).
- Notifications/message-requests flow unchanged.

Backend:

- Mount prefixes unchanged and active:
  - `/auth`
  - `/users`
  - `/friends`
  - `/notifications`
  - `/message-requests`
  - `/chats`
  - `/messages`
  - `/hangouts`
  - `/health`
- Request/response payload shape unchanged for existing clients.
- Socket event names and payload contracts unchanged.
- Realtime connection lifecycle and disconnect cleanup unchanged.

Build and runtime:

- Frontend dev server starts.
- Frontend production build passes.
- Backend dev server starts.
- `/health` endpoint responds.
- No unresolved imports.

## Suggested Implementation Workflow Once Planning Is Approved

1. Create one branch per phase or one linear branch with one commit per phase.
2. Before each phase, capture baseline behavior using the Final Regression Checklist.
3. Implement only the scoped phase changes.
4. Run phase verification checklist before any next change.
5. If any invariant drifts, rollback phase immediately and split the phase further.
6. After each phase, record pass/fail notes in the PR/commit description.
7. Do not combine high-risk phases into one PR.
8. Require explicit approval after each high-risk phase (Phases 8 through 13) before continuing.
