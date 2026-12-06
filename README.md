# CampusMitra

A role-based college campus web and Android companion app (React, TypeScript, Vite, Capacitor) with a Firebase Firestore / `localStorage` data layer.

---

## ⚠️ Prototype Warning & Current Status

> [!WARNING]
> **CampusMitra is currently a prototype / demonstration build.**
> - **Hardcoded Demo OTP:** Login uses a fixed OTP (`123456` in `src/firebase/config.ts` and `src/context/AuthContext.tsx`). It does **not** send real email or SMS OTPs, and `AuthContext` does **not** currently sign into Firebase Auth (`signInWithEmailAndPassword` / email-link).
> - **LocalStorage Fallback Active:** When `.env` has no live Firebase credentials (`hasLiveFirebaseConfig = false`), all reads and writes run in the browser's `localStorage` (`campusmitra_db_*`). Data does **not** sync across devices unless Firebase is configured.
> - **No Service Worker / Offline Cache:** `public/manifest.json` provides web app metadata, but no service worker is registered in `src/main.tsx` or `vite.config.ts`. Mobile packaging uses **Capacitor** (`./android`).
> - **No Push Notifications:** Alerts (`notifications` collection and `MyThreadsBadge`) are in-app only. FCM/APNs push notifications are not implemented.
> - **Client-Side Prototype Storage:** Complaint identity vault records are isolated by collection and Firestore rules, not client-side KMS/HSM envelope encryption. Uploaded complaint photos are stored as raw `FileReader` data URLs without EXIF stripping.

---

## 🚀 Features by Module

### 1. Anonymous Complaints (`src/components/complaints/`)
- **Alias Submission:** Students submit complaints (`FACILITY`, `TEACHER`, `STUDENT`, `OTHER`) with up to 3 image URLs or uploaded photos. Submissions receive a random `Student-XXXX` alias (`Math.random()`, 4 hex characters), while real user details are written separately to `complaint_identity_vault`.
- **Lifecycle & Moderation:** Admins review and transition complaints (`SUBMITTED`, `UNDER_REVIEW`, `PUBLISHED`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `REOPENED`, `REJECTED_SPAM`) and assign them to Faculty/HODs.
- **Audited Identity Reveal:** Admins/Super Admins can unlock `complaint_identity_vault` only after entering a formal reason of at least **8 characters**, recorded in `identity_access_log` and `audit_logs`.
- **24-Hour SLA Escalation:** Client-side check flags unreviewed `SUBMITTED` complaints older than 24 hours as `escalatedToPrincipal` when viewed.
- **Public Board & Reactions:** Displays alias-only posts with one changeable `UP`/`DOWN` vote per user (`complaint_reactions`).

### 2. Rulebook Chatbot (`src/components/chatbot/`, `src/services/geminiService.ts`)
- **Admin Rulebook Manager:** Admins upload/split rulebooks into tagged clauses (`rulebooks`, `rulebook_sections`), test queries in a sandbox, and publish or roll back versions.
- **Keyword Matching + Optional Gemini Synthesis:** Detects English, Hindi (Devanagari), or Hinglish queries, scores matching rulebook sections locally by keyword/tag weights, and optionally calls the Gemini `gemini-2.5-flash` REST endpoint if `VITE_GEMINI_API_KEY` is provided—falling back to returning the top matched section verbatim if no key is set.
- **Grounded Fallback & Logging:** Queries with no matching section return a `"Not found in rulebook"` office-contact message and log anonymously to `chat_logs` (no user ID stored).

### 3. KT & Study Files (`src/components/admin/KTAdminManager.tsx`, `src/components/faculty/KTFacultyManager.tsx`, `src/components/student/StudentKTView.tsx`)
- **Result Ingestion & Student Isolation:** Admins import supplementary exam (KT) CSV batches (`kt_results`, `kt_students`) and publish exam timetables (`kt_timetable`). Students view only their own `studentId` KT records and progression (`kt_status_history`).
- **Remedial Study Files:** Faculty upload `kt_study_files` with `PENDING` status; files remain hidden from students until approved by an Admin.

### 4. Faculty Finder (`src/components/student/StudentFacultyFinder.tsx`, `src/components/faculty/FacultyStatusBroadcaster.tsx`)
- **Directory & Live Status:** Students search faculty profiles (`faculty_profiles`, `departments`, `rooms`, `subjects`) and view real-time availability (`AVAILABLE`, `BUSY`, `IN_CLASS`, `ON_LEAVE`), cabin location, and expected return time (`faculty_status`).
- **Setup Completion Banner:** Alerts users when foundational setup (departments, rooms, subjects, or faculty profiles) is incomplete (`SetupIncompleteBanner.tsx`).

### 5. Department Notes Library (`src/components/student/DepartmentNotesLibrary.tsx`)
- **3-Level Hierarchy:** Organizes notes by **Academic Year &rarr; Subject &rarr; Exam Year** (`academic_years`, `department_notes`).
- **Moderation Workflow:** Faculty upload notes (`PENDING`) and can edit or delete their own pending uploads; Admins/Super Admins approve, reject with a reason, edit metadata, or delete notes before students can download `APPROVED` files.

### 6. In-App Notifications (`src/components/common/NotificationsInbox.tsx`)
- **Real-Time Drawer & Inbox:** Displays targeted (`recipientUserId`) or broadcast (`ALL`) alerts for complaint updates, KT updates, and system messages, with unread counts and read/delete actions.

### 7. Admin & Super Admin Tools (`src/components/admin/`, `src/components/superadmin/`)
- **Admin Control Center (`/admin`):** Ordered Setup Wizard (departments, rooms, subjects, user accounts, faculty profiles, legacy permission flags), Student/Faculty role switcher (`AdminRoleManager.tsx`—blocks Admin/Super Admin promotion and self-edits), analytics, and own-action audit logs.
- **Super Admin Portal (`/super-admin`):** Manage Admin/Super Admin accounts (create, edit, deactivate/reactivate with last-active-Super-Admin guard), assign all 4 roles, configure per-Admin module permissions, manage `system_settings` (college name, SLA hours, escalation contact, demo mode, `communityChat` flag), manage Community spaces, inspect all `audit_logs` and `identity_access_log` entries, and view per-Admin activity summaries.

### 8. Anonymous Community Chat (`src/components/community/`, `src/services/communityChatService.ts`)
- **Random Alias Event Pitches:** Students and faculty post college event ideas (max 500 chars, plain text) under a cryptographic random alias (`Student-XXXXXXXX`, 8 hex chars via `crypto.getRandomValues` with collision check) tied to a 128-bit `aliasId`. Public posts show only `displayAlias`, text, status chip, and `createdDay` (`YYYY-MM-DD`, no exact timestamp).
- **Private Admin-to-Alias Threads:** A community admin marks ideas **Interested**, **Needs changes**, **Not now**, **Convert to event**, or **Hide**, and can tap **Talk privately** to open an `idea_threads` conversation addressed to the `aliasId`.
- **Voluntary Reveal & In-App Badge:** The poster's `users/{uid}/aliases/{communityId}` link stays private to the owner. The poster sees an in-app badge (`MyThreadsBadge`) when an admin messages their alias and can reply, ignore, close the thread, or tap **Reveal my name** (irreversible confirmation dialog) to share their name inside that thread only.
- **Abuse Controls & Limits:**
  - **Honest Limits:** In a small college, writing style or specific idea details can still identify someone (the composer warns posters, and admins can edit or hide identifying text). There are no push notifications—new replies appear in-app only. The Firebase project owner can still technically inspect `users/{uid}/aliases` in the database console.
  - **Enforcement Split:** Text length/sanitization and daily rate limits (5 ideas/day/alias) are checked client-side and backed by Firestore rules (`alias_rate_limits` + `getAfter()`, `blocked_aliases`, SHA-256 `idea_reports` auto-hiding at 3 reports) **only when connected to live Firestore**; in `localStorage` mode, rules do not run.

---

## 👥 Roles & Permissions

CampusMitra defines four roles in `src/types/index.ts` (`UserRole`):

| Role | Theme | Route(s) | Capabilities |
|---|---|---|---|
| **STUDENT** | Blue (`bg-blue-600`) | `/student/*` | Faculty Finder directory & live status; Rulebook Chatbot; submit & track anonymous complaints; view own KT results & timetable; download approved Department Notes; post & reply anonymously in Community Chat. |
| **FACULTY** | Green (`bg-emerald-600`) | `/faculty/*` | Broadcast live cabin status; view public complaint board (alias only) & update assigned complaints; upload pending KT study files & department notes; query Rulebook Chatbot; view in-app notifications; participate in Community Chat (and moderate if added to `communities.adminIds`). |
| **ADMIN** | Rose (`bg-rose-600`) | `/admin/*` | Manage permitted modules; switch user roles between `STUDENT` and `FACULTY` only (cannot touch `ADMIN`/`SUPER_ADMIN` or own role); moderate complaints & view identity vault with mandatory ≥8-char reason; approve notes/KT files; review Community Chat ideas & open private threads if in `adminIds`; view own `audit_logs`. |
| **SUPER_ADMIN** | Violet (`bg-violet-600`) | `/super-admin/*`, `/admin/*` | All Admin capabilities plus: create/edit/deactivate/reactivate Admin & Super Admin accounts; assign any of the 4 roles; configure Admin `modulePermissions`; manage `system_settings` & `communities`; read all `audit_logs` & `identity_access_log` entries; view platform-wide & per-Admin analytics. |

### Module Permission Keys

- **`User.modulePermissions` (`AdminModulePermissions` in `src/types/index.ts`):**
  `complaints`, `rulebook`, `kt`, `facultyFinder`, `notesLibrary`, `analytics`, `communityChat` (enforced in `AdminDashboard.tsx` and `firestore.rules` via `hasModulePermission()`).
- **`user_permissions` collection (`UserPermissions.modules`, Setup Wizard Step 6):**
  `rulebookAdmin`, `complaintsAdmin`, `facultySetup`, `ktAdmin`, `analyticsAdmin`.

---

## 🛠️ Tech Stack

Versions from [package.json](./package.json):

| Category | Technology & Version |
|---|---|
| UI & Routing | `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `react-router-dom` (`^7.18.6`), `lucide-react` (`^1.77.0`) |
| Language & Build | `typescript` (`~7.0.2`), `vite` (`^8.3.6`), `@vitejs/plugin-react` (`^6.1.2`) |
| Styling | `tailwindcss` (`^4.3.5`), `@tailwindcss/vite` (`^4.3.5`) |
| Backend SDK | `firebase` (`^13.4.0`) — Cloud Firestore, Storage, Auth initialized; `localStorage` fallback built in |
| Mobile Wrapper | `@capacitor/core` (`^8.6.2`), `@capacitor/android` (`^8.6.2`), `@capacitor/cli` (`^8.6.2`) |
| Linting & Rules Testing | `oxlint` (`^1.90.0`), `@firebase/rules-unit-testing` (`^6.0.0`), `firebase-tools` (`^15.38.1`) |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    Web["Web Browser / PWA Shell"] --> App["React App (Pages, Context, Services)"]
    Droid["Android Capacitor WebView"] --> App
    App --> DB["dbService (src/services/dbService.ts)"]
    DB -->|"hasLiveFirebaseConfig == false (Default Demo)"| LS["LocalStore (browser localStorage)"]
    DB -->|"hasLiveFirebaseConfig == true (.env set)"| FS["Cloud Firestore + firestore.rules"]
    App -->|"Optional VITE_GEMINI_API_KEY"| Gem["Gemini REST API (fallback: local keyword match)"]
```

---

## 📁 Folder Structure

```text
.
├── android/                          # Capacitor Android native project
├── public/                           # Static icons (favicon.svg, icons.svg, logo.svg) & manifest.json
├── src/
│   ├── assets/                       # Vite / React / hero image assets
│   ├── components/
│   │   ├── admin/                    # SetupWizard, UserManager, AdminRoleManager, PermissionsManager,
│   │   │                             # DepartmentManager, RoomManager, SubjectManager,
│   │   │                             # FacultyProfileManager, RulebookManager, KTAdminManager,
│   │   │                             # AdminAnalyticsAndAudit
│   │   ├── chatbot/                  # RulebookChatbot
│   │   ├── common/                   # AccessDenied, ConfirmModal, NotificationsInbox, ProtectedRoute,
│   │   │                             # PrototypeDisclaimer, RoleBadge, SetupIncompleteBanner
│   │   ├── community/                # CommunityChat, AdminIdeaReview, PrivateThread, MyThreadsBadge
│   │   ├── complaints/               # ComplaintSubmissionForm, PublicComplaintBoard, AdminComplaintsModerator
│   │   ├── faculty/                  # FacultyStatusBroadcaster, KTFacultyManager
│   │   ├── layout/                   # AppLayout (desktop sidebar + mobile bottom bar)
│   │   ├── student/                  # StudentFacultyFinder, StudentMyComplaints, StudentKTView,
│   │   │                             # DepartmentNotesLibrary
│   │   └── superadmin/               # AdminManagement, RoleAndPermissions, SystemSettingsPage,
│   │                                 # AuditAndOversight, PlatformAnalytics, CommunityManager
│   ├── context/                      # AuthContext, ToastContext
│   ├── firebase/                     # config.ts, seed.ts
│   ├── hooks/                        # useCollegeSetup.ts, useCommunityThreads.ts
│   ├── pages/
│   │   ├── Login.tsx
│   │   ├── admin/AdminDashboard.tsx
│   │   ├── faculty/FacultyDashboard.tsx
│   │   ├── student/StudentDashboard.tsx
│   │   └── superadmin/SuperAdminDashboard.tsx
│   ├── services/                     # dbService.ts, communityChatService.ts, complaintService.ts,
│   │                                 # facultyService.ts, geminiService.ts, ktService.ts
│   ├── types/                        # index.ts
│   ├── utils/                        # authUtils.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── tests/
│   └── firestore.rules.test.mjs      # Firestore emulator unit tests for Community Chat rules
├── .env.example                      # Environment variable template
├── capacitor.config.ts               # Capacitor config (appId: com.campusmitra.app, webDir: dist)
├── firebase.json                     # Points Firebase CLI to firestore.rules
├── firestore.rules                   # Firestore security rules
├── index.html
├── LICENSE                           # MIT License
├── package.json
└── vite.config.ts
```

---

## 🗄️ Data Collections

Access permissions below reflect [firestore.rules](./firestore.rules):

| Collection | Purpose | Read | Write |
|---|---|---|---|
| `users` | Pre-registered user profiles, roles, and `modulePermissions` | Any signed-in user | Create: `SUPER_ADMIN` (any) or `ADMIN` (`STUDENT`/`FACULTY` only). Update: `SUPER_ADMIN`, `ADMIN` (only `STUDENT`↔`FACULTY`, not self), or owner (without role change). Delete: `SUPER_ADMIN` |
| `users/{uid}/aliases/{communityId}` | Private per-community anonymous `aliasId` and `displayAlias` | Owner (`uid`) only | Owner create only; update/delete blocked |
| `system_settings` | Institution name, SLA hours, escalation contact, demo & `communityChat` flags | Any signed-in user | `SUPER_ADMIN` only |
| `departments`, `rooms`, `subjects`, `academic_years`, `faculty_profiles` | Campus directory & curriculum metadata | Any signed-in user | `hasModulePermission('facultyFinder')` |
| `user_permissions` | Legacy Setup Wizard module permission overrides | Owner or `ADMIN`/`SUPER_ADMIN` | `SUPER_ADMIN` only |
| `faculty_status` | Live faculty cabin availability and location | Any signed-in user | Faculty owner or `hasModulePermission('facultyFinder')` |
| `complaints` | Public anonymous grievances (`Student-XXXX` alias) | Any signed-in user | Create: `STUDENT` (`SUBMITTED`). Update: `hasModulePermission('complaints')`, assigned `FACULTY`, or `STUDENT` (`RESOLVED`/`CLOSED`/`REOPENED`). Delete: `SUPER_ADMIN` |
| `complaint_identity_vault` | Student identity records for complaints (isolated from public feed) | `ADMIN` & `SUPER_ADMIN` only | Create: `STUDENT` (`realUserId == uid`). Update: blocked. Delete: `SUPER_ADMIN` |
| `complaint_updates` | Resolution progress notes and proof photo URLs | Any signed-in user | Create: `hasModulePermission('complaints')` or `FACULTY`. Update/Delete: `hasModulePermission('complaints')` |
| `complaint_reactions` | One `UP`/`DOWN` vote per user per complaint | Any signed-in user | Owner (`userId == uid`) |
| `identity_access_log` | Append-only audit trail of identity vault reveals with reason | `SUPER_ADMIN` (all) or `ADMIN` (own `accessedByUserId`) | Create: `ADMIN`/`SUPER_ADMIN` (`accessedByUserId == uid`). Update/Delete: blocked |
| `rulebooks`, `rulebook_sections` | Versioned college rulebook clauses for chatbot | Any signed-in user | `hasModulePermission('rulebook')` |
| `chat_logs` | Anonymous chatbot query logs | `hasModulePermission('analytics')` | Create: any signed-in user. Update/Delete: blocked |
| `kt_results`, `kt_timetable` | Supplementary exam CSV batches and schedules | Any signed-in user | `hasModulePermission('kt')` |
| `kt_students` | Student KT records | `hasModulePermission('kt')`, `FACULTY`, or student owner | `hasModulePermission('kt')` |
| `kt_study_files` | Remedial KT study files (`PENDING` → `APPROVED`) | `hasModulePermission('kt')`, `FACULTY`, or `STUDENT` (`APPROVED` only) | Create: `FACULTY` (`PENDING`). Update/Delete: `hasModulePermission('kt')` |
| `department_notes` | Notes library (`Academic Year → Subject → Exam Year`) | `hasModulePermission('notesLibrary')`, `FACULTY`, or `STUDENT` (`APPROVED` only) | `hasModulePermission('notesLibrary')`, or `FACULTY` on own `PENDING` notes |
| `kt_status_history` | Append-only student KT grade/status transitions | `hasModulePermission('kt')` or student owner | Create: `hasModulePermission('kt')`. Update/Delete: blocked |
| `notifications` | In-app notification inbox items | Recipient (`recipientUserId == uid`) or `ADMIN`/`SUPER_ADMIN` | Create: any signed-in user. Update/Delete: recipient owner |
| `audit_logs` | Append-only administrative & system audit log | `SUPER_ADMIN` (all) or `ADMIN` (own `actorUserId`) | Create: any signed-in user. Update/Delete: blocked |
| `communities` | Anonymous Community Chat spaces & `adminIds[]` | Any signed-in user | `SUPER_ADMIN` only |
| `community_ideas` | Public anonymous event pitches (`createdDay` only, no UID) | Any signed-in user (excluding `hidden`, except community admins) | Create: matching alias, unblocked, ≤5/day via `alias_rate_limits`. Update: community admin or signed-in report batch |
| `idea_threads` | Private threads between community admin and poster `aliasId` | Community admin or matching poster alias | Create: community admin. Update: admin or matching poster (`status: 'closed'`) |
| `thread_messages` | Messages (`text` or voluntary `reveal`) inside an open thread | Thread's community admin or matching poster alias | Create: matching sender side only (`admin`=`text`, `poster`=`text`/`reveal`). Update/Delete: blocked |
| `idea_reports` | One-way SHA-256 hashed duplicate-report guard | Community admin of the idea | Create: signed-in user with matching SHA-256 doc ID, no `reportedBy`/`uid`. Update/Delete: blocked |
| `blocked_aliases` | Blocked aliases per community (`{communityId}_{aliasId}`) | Community admin | Community admin |
| `alias_rate_limits` | Daily per-alias post counter (`{communityId}_{aliasId}_{createdDay}`) | Community admin or matching poster alias | Matching poster alias create (`count == 1`) / increment (`count <= 5`) |

---

## ⚙️ Getting Started

### Prerequisites
- **Node.js** (tested with Node `v24.x`; `v20+` recommended for `@firebase/rules-unit-testing` and Vite 8)
- **npm**
- **Java JDK** (JDK 21 used for Firestore Emulator & Android Gradle builds) and **Android SDK / Android Studio** (only needed for Android APK builds)

### Install Dependencies
```bash
npm install
```

### Environment Setup (`.env`)
Copy [.env.example](./.env.example) to `.env` and fill in your values locally (do **not** commit `.env`):
```env
VITE_FIREBASE_API_KEY=your_firebase_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_GEMINI_API_KEY=your_gemini_api_key_here
```
> Leaving `.env` empty or unset keeps `hasLiveFirebaseConfig = false`, running the app in single-browser `localStorage` demo mode.

### Run & Build
```bash
npm run dev      # Start Vite dev server
npm run build    # Type-check (tsc -b) and build production assets to dist/
npm run lint     # Run oxlint across the repo
```

---

## 📱 Run on Your Phone

### Website on your phone (same Wi-Fi)
```bash
npm run dev -- --host
```
Open `http://<your-PC-LAN-IP>:5173` in your phone's browser (find your PC's IPv4 address with `ipconfig`). Allow port `5173` in Windows Firewall if the page does not load. Note that data syncs between devices **only if Firebase is configured**. In `localStorage` mode, each device keeps its own data.

### Android app (Capacitor)
```bash
npm run build
npx cap sync android
npx cap open android     # then press Run in Android Studio
# or a debug APK:
cd android
gradlew.bat assembleDebug
```
Enable **Developer options** and **USB debugging** on your phone, connect via USB, and install `android/app/build/outputs/apk/debug/app-debug.apk`. You can debug the Android WebView from desktop Chrome at `chrome://inspect`.

> This creates a **debug** APK only. A production release build requires a signing keystore, `debuggable=false`, and `allowBackup=false`.

---

## 👤 Demo Accounts (Local Demos Only)

All 4 accounts below are seeded in [src/firebase/seed.ts](./src/firebase/seed.ts). When `DEMO_MODE = true` (default in `src/firebase/config.ts`), the OTP is hardcoded to **`123456`** (for local demos only; `@demo.edu` aliases also map to `@campusmitra.edu` in `dbService.getUserByEmail`):

| Role | Email | Demo OTP | Persona |
|---|---|---|---|
| **SUPER_ADMIN** | `superadmin@campusmitra.edu` | `123456` | Dr. Rajesh Sharma (Dean) |
| **ADMIN** | `admin@campusmitra.edu` | `123456` | Prof. Meera Iyer (Administrative Officer) |
| **FACULTY** | `faculty@campusmitra.edu` | `123456` | Prof. Sneha Deshmukh (HOD CS, `isHOD: true`) |
| **STUDENT** | `student@campusmitra.edu` | `123456` | Aarav Verma (Roll No: `CS-2023-042`) |

---

## 🧪 Testing

### Automated Checks (Verified via CLI)
```bash
npm run build
npx oxlint src
firebase emulators:exec --only firestore "npm run test:rules"
```
- `npm run build`: TypeScript compilation (`tsc -b`) + Vite production bundle.
- `npx oxlint src`: Static lint checks across `src/`.
- `firebase emulators:exec --only firestore "npm run test:rules"`: Runs 7 automated Firestore security rules tests in [tests/firestore.rules.test.mjs](./tests/firestore.rules.test.mjs) (owner-only aliases, alias-spoofing denial, 5/day rate limit, blocked-alias denial, non-admin lock, poster compound-query thread reads, cross-student isolation, and SHA-256 report deduplication + auto-hide).
- **Not automated:** There are no automated React component or browser E2E tests.

### Manual Verification Checklist
| Role | Scenario | Expected Result |
|---|---|---|
| **Student** | Open `/admin`, `/super-admin`, or `/faculty` directly | Blocked by `ProtectedRoute`; shows 403 Access Denied. |
| **Student** | Submit an anonymous complaint | Assigned a `Student-XXXX` alias; real details written only to `complaint_identity_vault`. |
| **Student** | Post an idea in **Community** and inspect network/storage | Public doc has `displayAlias`, `aliasId`, `createdDay` (`YYYY-MM-DD`), and no UID/email. |
| **Admin** | Unlock complaint identity vault | Requires a written reason of at least 8 characters; logged to `identity_access_log`. |
| **Admin** | Try promoting a user to `ADMIN`/`SUPER_ADMIN` or editing own role | Blocked in UI (`AdminRoleManager.tsx`) and `firestore.rules`. |
| **Admin** | Mark a Community idea **Interested** and tap **Talk privately** | Opens `idea_threads`; poster receives in-app `MyThreadsBadge` and can reply or **Reveal my name**. |
| **Super Admin** | Promote/demote roles, edit `system_settings`, toggle `communityChat` | Changes take effect and write append-only `audit_logs` entries. |

---

## 🛡️ Security and Privacy Model

- **Firestore Rules vs. UI-Only Enforcement:**
  - **Enforced by [firestore.rules](./firestore.rules) (when live Firebase Auth & Firestore are active):** Role checks on `users`, anti-escalation (`ADMIN` restricted to `STUDENT`↔`FACULTY`, `!isOwner(userId)`), `system_settings` Super-Admin-only writes, `complaint_identity_vault` read restriction, append-only `audit_logs`/`identity_access_log`, private `users/{uid}/aliases/{communityId}`, Community Chat alias matching, `blocked_aliases`, daily 5-post `alias_rate_limits`, and SHA-256 `idea_reports`.
  - **Enforced only in UI / Client Code:** Route guards (`ProtectedRoute`), `AdminDashboard` tab visibility (when in `localStorage` mode), `AuthContext` demo OTP check, 24-hour SLA escalation calculation (`complaintService.checkAndEscalateSLA`), and all checks while running in `localStorage` fallback mode.
- **Anonymous Complaints Alias & Vault:**
  - `complaintService.generateRandomAlias()` uses `Math.random()` (`Student-XXXX`, 4 hex chars, no collision check).
  - Real student identity is saved in `complaint_identity_vault/{complaintId}`. Only `ADMIN` and `SUPER_ADMIN` can open it via `AdminComplaintsModerator.tsx` / `complaintService.viewIdentityWithAudit()`, and only after entering a justification of **at least 8 characters**.
- **Photo EXIF Metadata:** `ComplaintSubmissionForm.tsx` reads uploaded images directly via `FileReader.readAsDataURL(file)` and **does not strip EXIF metadata** (GPS coordinates, camera/device details). Do not upload sensitive photos in production without adding client/server EXIF stripping.
- **API Keys & Gemini Calls:** `VITE_GEMINI_API_KEY` is read directly in browser code (`src/services/geminiService.ts`), meaning any key placed in `.env` is bundled into client JS. For production, proxy Gemini API calls behind a Firebase Cloud Function or backend endpoint.
- **Sensitive Student Data & DPDP Act Notice:** Student records (KT marks, roll numbers, grievance identities, audit trails) constitute personal data under India's **Digital Personal Data Protection (DPDP) Act**. Before production deployment, follow up with proper consent notices, Firebase Auth enforcement, server-side KMS encryption/access controls, retention policies, and data-principal rights workflows *(not legal advice)*.

---

## ⚠️ Known Limitations

1. **No Firebase Auth Session on Login:** `AuthContext.tsx` verifies against `users` + hardcoded OTP `123456` without signing into Firebase Auth (`request.auth` would be `null` against deployed production rules until Auth is wired).
2. **LocalStorage Fallback Does Not Sync Across Devices:** Without `.env` Firebase credentials, web and Android devices keep isolated local data.
3. **No Push Notifications:** Alerts and Community Chat thread replies appear in-app only (`NotificationsInbox` / `MyThreadsBadge`).
4. **No Service Worker Offline Caching:** `public/manifest.json` exists, but no service worker is registered.
5. **Client-Side 24-Hour SLA Escalation:** Escalation flags update when complaints are loaded in the browser rather than via a scheduled backend job.
6. **Unstripped Photo EXIF & Mock Storage:** Complaint photos uploaded as files are stored as raw base64 data URLs with EXIF intact when Firebase Storage is not wired.
7. **Client-Bundled Gemini Key:** `geminiService.ts` calls the Gemini REST API directly from the client if `VITE_GEMINI_API_KEY` is set.
8. **Direct `localStore` Vault Lookup:** `complaintService.viewIdentityWithAudit` reads `localStore` directly rather than `dbService.getDocument`.

---

## 🗺️ Roadmap (Planned / Not Built)

- **Real Authentication (Planned):** Replace hardcoded `123456` OTP with Firebase Authentication (Email Link / Phone OTP / SSO).
- **Push Notifications (Planned):** Add FCM / `@capacitor/push-notifications` for mobile alerts and Community Chat replies.
- **Serverless Backend & Scheduled Jobs (Planned):** Proxy Gemini API calls through Cloud Functions, run hourly 24-hour SLA escalation checks, and support cross-community thread queries without requiring `communityId` filters (requires Blaze plan).
- **Production Media & Encryption (Planned):** Upload attachments to Firebase Storage with EXIF stripping and protect vault entries with Cloud KMS envelope encryption.
- **Offline PWA Support & Release Signing (Planned):** Register a Vite PWA service worker and configure Android release keystore signing (`debuggable=false`, `allowBackup=false`).

---

## 🔧 Troubleshooting

- **`npm run build` fails with a TypeScript error:** Run `npm install` again to ensure dependencies match `package-lock.json`, and check your Node.js version (tested on Node 24; `package.json` does not define an `engines` field, so use Node 20+).
- **Blank screen or unreachable page on the phone browser:** The dev server was started without `--host` (run `npm run dev -- --host`), or Windows Firewall is blocking port `5173`.
- **Data does not appear on a second device:** Firebase is not configured in `.env`, so the app is running in single-device `localStorage` fallback mode.
- **Old demo data after an update:** Open browser DevTools &rarr; Application &rarr; Local Storage &rarr; clear `campusmitra_*` keys (or run `localStorage.clear()` in Console) and reload the page.
- **Android build fails:** Run `npm run build` and `npx cap sync android` after every web change, and verify Android SDK + JDK 21 are installed and on `JAVA_HOME` / `PATH`.
- **Firestore `permission-denied`:** Ensure [firestore.rules](./firestore.rules) is deployed (`firebase deploy --only firestore:rules`), the user is signed into Firebase Auth, and their `users/{uid}` document has a valid `role` (`STUDENT`, `FACULTY`, `ADMIN`, `SUPER_ADMIN`).

---

## 📄 License

Licensed under the [MIT License](./LICENSE).
