# CampusMitra - role-based college campus app (Prototype)

> **CampusMitra** is a role-based, mobile-friendly college campus companion web application built as an installable Progressive Web App (PWA). It provides unified digital workflows for anonymous grievance redressing, an AI-powered multilingual rulebook chatbot, live faculty cabin tracking with virtual queuing & appointment booking, and university supplementary exam (KT) result management.

---

## ⚠️ Prototype Warning & Disclaimer

> [!CAUTION]
> **This software is an educational prototype and demonstration build.**
> 1. **Demo OTP Mode:** The authentication flow uses a mock OTP engine where the one-time passcode is fixed to `123456` (configured by the `DEMO_OTP` and `DEMO_MODE` flags in `src/firebase/config.ts`).
> 2. **Identity Vault Encryption:** The student complaint identity isolation in `complaint_identity_vault` is designed for role-isolated architectural demonstration. In this prototype, data separation is enforced via Firestore collection partitioning and security rules; it does **not** employ hardware-backed envelope encryption (such as Google Cloud KMS or AWS KMS).
> 3. **Gemini API Key:** If configured in `.env`, the `VITE_GEMINI_API_KEY` is bundled in the frontend client build for demonstration purposes. In production, all AI requests must be proxied through a serverless backend or Cloud Function to protect API credentials.

---

## 🚀 Features by Module

### 1. Anonymous Complaints (Identity Hidden)
- **Zero-Trace Submission:** Students file complaints regarding Faculty, Students, or Campus Facilities with optional photo proofs (up to 3).
- **Cryptographic Random Alias:** The frontend assigns a random alias (e.g. `Student-7F3A`) unlinked to user IDs. The true user identity is stored in an isolated collection (`complaint_identity_vault`).
- **Strict Role Transition Pipeline:** Enforces valid lifecycle status changes: `SUBMITTED` &rarr; `UNDER_REVIEW` &rarr; `PUBLISHED` &rarr; `ASSIGNED` &rarr; `IN_PROGRESS` &rarr; `RESOLVED` &rarr; `CLOSED` (or `REOPENED` / `REJECTED`).
- **Audited Admin Identity Reveal:** Admins can only view the student's true identity after entering a mandatory reason, permanently recorded in `identity_access_log`.
- **24-Hour SLA Timer & Escalation:** Flags complaints unreviewed for over 24 hours as **"ESCALATED to Principal"**.
- **Public Feed & Reactions:** Publicly viewable grievances display the alias only and allow exactly one reaction (thumbs up/down) per user.
- **Staff Resolution Work Orders:** Assigned non-teaching staff submit repair progress updates, upload proof of completion, and mark tasks as resolved.

### 2. Rulebook Chatbot
- **Admin Section Parser & Editor:** Administrative tools to ingest, edit, tag, and publish clauses with page numbers and clause tags.
- **Side-by-Side Test Sandbox & Version Rollback:** Administrators test questions in an isolated preview sandbox before publishing live. Full version history and one-click rollback are supported.
- **Bilingual & Hinglish Q&A:** Detects queries in English, Hindi, and Hinglish, returning grounded answers strictly synthesized from published clauses in the user's language.
- **Clickable Source Modal Citations:** Displays verifiable citation pills (Section name, Clause number, Page number) that open modal previews of the rulebook text.
- **Out-of-Domain Safety:** Responds with a standard *"Not found in rulebook"* message and official college office contact information if an answer cannot be grounded. It never hallucinates outside policies.
- **Unanswered Query Logging:** Anonymously logs ungrounded questions into `chat_logs` so admins can improve the rulebook.

### 3. Faculty Finder
- **Live Presence Broadcasting:** Faculty members publish their real-time status (`AVAILABLE`, `BUSY`, `IN_CLASS`, `ON_LEAVE`), current cabin location, and expected return time.
- **Path 1: Virtual Queuing (Available Faculty):** Students take a digital token, view their live position in line, and receive real-time alerts when called by faculty. Enforces a maximum of one active ticket per student.
- **Path 2: Consultation Appointments (Busy Faculty):** Students request specific time slots with purpose descriptions. Slot collision detection prevents double-booking. Faculty can accept, reject, reschedule, or hold meetings.
- **Consultation Feedback:** Students submit star ratings and feedback upon completion.

### 4. KT (Allowed To Keep Term) Supplementary Exam Module
- **Admin Ingestion & Pipeline Control:** Admins upload exam result CSVs, preview flagged KT candidates, verify batches, and publish lists to students.
- **Faculty Study Material Repository:** Faculty members upload subject notes and previous year question papers. Uploads remain `PENDING` until approved by Admin.
- **Supplementary Exam Timetable:** Admins schedule and publish re-examination timetables with room allocations and dates.
- **Strict Student Data Isolation:** Students can only query and view their own personal KT status and cleared history; other student records are strictly blocked.

---

## 👥 User Roles & Permissions

| Role | Color Theme | Dashboard Capabilities |
|---|---|---|
| **STUDENT** | **Blue** (`bg-blue-600`) | Query Rulebook Chatbot; submit anonymous complaints; track own complaint status & reopen; view Faculty Finder status; join live virtual queue (1 token); book consultation appointments; view personal KT results & timetable; download approved study materials. |
| **ADMIN** (incl. Super Admin) | **Pink / Red** (`bg-rose-600`) | Setup Wizard (departments, rooms, subjects, faculty profiles, accounts, module permissions); review & moderate complaints; audited access to student identity vault; assign complaints to staff; publish & rollback rulebooks; verify and publish KT results; approve study files; publish re-exam timetable; view executive analytics & audit logs. |
| **STAFF** (Non-teaching) | **Orange** (`bg-amber-600`) | View assigned facility complaints; post work progress updates; upload photo proof of resolution; mark complaints resolved; consult rulebook chatbot; search faculty cabin locations; receive work notifications. |
| **FACULTY** (incl. HOD) | **Green** (`bg-emerald-600`) | Broadcast live cabin status (location + return time); manage virtual queue (call next, mark complete, skip no-show); manage appointments (accept, reject, reschedule); view KT batch statistics; upload study notes & question papers; view public complaint board (alias only); query chatbot. |

---

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript, React Router v7
- **Styling:** Tailwind CSS v4, Lucide React icons
- **Backend & Database:** Firebase Authentication, Cloud Firestore (Real-time `onSnapshot`), Firebase Storage
- **AI Engine:** Google Gemini API (`@google/genai` pattern) + Grounded Multilingual Rulebook Fallback Engine
- **Platform:** Progressive Web App (PWA) with manifest, responsive mobile bottom navigation, and desktop card-sidebar layout

---

## 📁 Folder Structure

```
capmus sloution/
├── public/                 # Static assets, SVG icons, and PWA manifest.json
├── src/
│   ├── components/         # Modular React UI components
│   │   ├── admin/          # Admin setup wizard, rulebook editor, KT manager, analytics & audit
│   │   ├── chatbot/        # Rulebook chatbot UI, citation previews, and conversation logs
│   │   ├── common/         # Role badges, protected route gates, setup banners, toast, notifications
│   │   ├── complaints/     # Complaint forms, public board, moderation, and staff work orders
│   │   ├── faculty/        # Status broadcaster, queue manager, appointments, and KT uploads
│   │   ├── layout/         # Responsive app layout, desktop sidebar, and mobile navigation
│   │   └── student/        # Faculty finder, student queue ticket, personal complaints, KT view
│   ├── context/            # React context providers (AuthContext, ToastContext)
│   ├── firebase/           # Firebase initialization, seed data, and demo user constants
│   ├── hooks/              # Custom hooks (e.g. useCollegeSetup)
│   ├── pages/              # Top-level page routes for Auth, Student, Admin, Staff, and Faculty
│   ├── services/           # DB service (with local reactive fallback), Gemini service, complaint & KT services
│   ├── types/              # Comprehensive TypeScript interfaces for all Firestore data entities
│   ├── App.tsx             # Main routing configuration with role-based Route Guards
│   └── main.tsx            # Application entrypoint
├── firestore.rules         # Server-enforced Firestore security rules
├── .env.example            # Sample environment variables template
├── package.json            # Dependencies and scripts
└── vite.config.ts          # Vite build tool and dev server configuration
```

---

## 📋 Prerequisites

- **Node.js:** `v18.x` or higher (`v20.x` LTS recommended)
- **Package Manager:** `npm` (v9+) or `pnpm`
- **Firebase Account:** A project with Authentication (Email/Password or Email Link), Cloud Firestore, and Firebase Storage enabled
- **Google Gemini API Key:** (Optional) An API key from [Google AI Studio](https://aistudio.google.com/) for the rulebook AI synthesis

---

## ⚙️ Setup Steps

Follow these numbered steps to run CampusMitra locally:

1. **Clone the repository and install dependencies:**
   ```bash
   git clone <repository-url>
   cd "capmus sloution"
   npm install
   ```

2. **Create and configure your Firebase project:**
   - Open the [Firebase Console](https://console.firebase.google.com/).
   - Create a new project named `campusmitra`.
   - In **Build** &rarr; **Authentication**, enable the **Email/Password** or **Email Link (Passwordless)** sign-in provider.
   - In **Build** &rarr; **Firestore Database**, create a database in production mode.
   - In **Build** &rarr; **Storage**, create a default storage bucket.

3. **Configure environment variables:**
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and fill in your Firebase web app config and Gemini API key.

4. **Deploy Firestore Security Rules:**
   - Install the Firebase CLI if you haven't already:
     ```bash
     npm install -g firebase-tools
     firebase login
     firebase init firestore
     ```
   - Deploy the rules defined in `firestore.rules`:
     ```bash
     firebase deploy --only firestore:rules
     ```

5. **Run the Seed Script (Initialize Demo Data):**
   - CampusMitra includes a self-healing reactive database service (`src/services/dbService.ts`) pre-seeded with departments, rooms, subjects, faculty profiles, demo rulebooks, complaints, and KT batches upon first launch.

6. **Start the local development server:**
   ```bash
   npm run dev
   ```
   - Open your browser at `http://localhost:5173`.

---

## 🔑 Environment Variables Table

| Variable Name | Purpose | Example Value |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase Web API authentication key | `AIzaSyD-ExampleKey1234567890` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase OAuth & Auth handler domain | `campusmitra-app.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Google Cloud & Firebase project identifier | `campusmitra-app` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Cloud Storage bucket for complaint photos & notes | `campusmitra-app.appspot.com` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Cloud Messaging numerical sender ID | `123456789012` |
| `VITE_FIREBASE_APP_ID` | Unique Firebase application identifier | `1:123456789012:web:abcdef123456` |
| `VITE_GEMINI_API_KEY` | Google Gemini API key for rulebook AI synthesis | `AIzaSyB-ExampleGeminiKey12345` |

*(A clean template is available in [.env.example](file:///.env.example). Never commit `.env` containing production keys to source control).*

---

## 👤 Demo Accounts

The application includes pre-configured demo personas. When `DEMO_MODE = true`, enter any registered email and supply the demo OTP: `123456`. You can also switch personas in one click using the **"Switch Role"** header menu.

| Role | Email Address | Password / OTP | Description |
|---|---|---|---|
| **ADMIN** | `admin@demo.edu` *(or admin@campusmitra.edu)* | `123456` | Dr. Rajesh Sharma (Dean / Super Admin) |
| **FACULTY** | `faculty@demo.edu` *(or faculty@campusmitra.edu)* | `123456` | Prof. Sneha Deshmukh (Head of CS Department) |
| **STAFF** | `staff@demo.edu` *(or staff@campusmitra.edu)* | `123456` | Ramesh Pawar (Facilities & Maintenance Lead) |
| **STUDENT** | `student@demo.edu` *(or student@campusmitra.edu)* | `123456` | Aarav Verma (Roll No: CS-2023-042) |

---

## 🗄️ Firestore Collections List

| Collection Name | Purpose |
|---|---|
| `users` | Pre-registered user directory containing role, department, contact info, and status. |
| `departments` | Academic departments (e.g. Computer Science, Mechanical, Electronics). |
| `rooms` | Campus locations, cabin numbers, labs, and office buildings. |
| `subjects` | Course curriculum subjects mapped to academic departments. |
| `faculty_profiles` | Academic designations, cabin associations, and subject assignments. |
| `user_permissions` | Granular override flags for module-level capabilities. |
| `faculty_status` | Real-time presence broadcasts (Available, Busy, In class, On leave, location, return time). |
| `queues/{facultyId}/entries` | Sub-collection for real-time virtual queue tokens and calling status. |
| `appointments` | Scheduled 1-on-1 consultations with date, slot, reason, and confirmation status. |
| `feedback` | Post-consultation student feedback ratings and suggestions. |
| `complaints` | Public grievance documents containing alias (`Student-XXXX`), categories, text, and photo URLs. |
| `complaint_identity_vault` | **Admin-only** collection holding true student IDs unlinked from public queries. |
| `complaint_updates` | Threaded progress logs, notes, and resolution proofs posted by Staff and Admins. |
| `complaint_reactions` | User reactions on public complaints (strict 1 vote per user). |
| `identity_access_log` | Append-only audit trail logging whenever an Admin views an identity in the vault. |
| `rulebooks` | Versioned university rulebooks with title, academic year, and live flags. |
| `rulebook_sections` | Chunked rulebook clauses with page numbers, clause tags, and searchable text. |
| `chat_logs` | Logs of student chatbot queries (anonymized) to detect unaddressed rulebook topics. |
| `kt_results` | Master supplementary exam batches uploaded via CSV by administrators. |
| `kt_students` | Per-student KT status records (read-only for students, restricted to own user ID). |
| `kt_study_files` | Faculty notes and papers requiring Admin approval prior to student visibility. |
| `kt_timetable` | Supplementary examination date sheets, room seatings, and time slots. |
| `kt_status_history` | Audit trail of student grade and clearance progression over multiple attempts. |
| `notifications` | Targeted user alerts for queue calls, complaint updates, and timetable releases. |
| `audit_logs` | Append-only system-wide audit records tracking administrative and moderation actions. |

---

## 🔒 Security Rules Summary

CampusMitra's security is enforced on the server side via [firestore.rules](file:///firestore.rules). Frontend routing guards provide UX convenience, while security rules guarantee data integrity:

- **Role Verification:** Requests extract `get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role` to verify authorization.
- **Admin Full Access:** Admins have read/write access to structural configuration (`departments`, `rooms`, `subjects`, `faculty_profiles`, `users`, `rulebooks`, `kt_results`).
- **Identity Vault Isolation:** `complaint_identity_vault` allows `read` **only** to users with `role == 'ADMIN'`. Students, Faculty, and Staff are rejected (HTTP 403). Writes are permitted only during initial student creation.
- **Complaint Reads:** Public complaint board documents in `complaints` contain no sensitive IDs and can be read by all authenticated users.
- **Staff Restrictions:** Staff can update only complaints assigned to them (`resource.data.assignedToStaffId == request.auth.uid`), posting progress notes and resolution proofs.
- **Student KT Isolation:** In `kt_students`, students can only read records where `resource.data.studentId == request.auth.uid`. Querying other students' grades is rejected.
- **Study Files Moderation:** Students can only read `kt_study_files` where `resource.data.approvalStatus == 'APPROVED'`. Faculty can create records with status `'PENDING'`.
- **Append-Only Logs:** Collections `identity_access_log` and `audit_logs` allow create operations but strictly disallow update or delete operations to prevent tampering.

---

## ✅ Phase Checklist

- [x] **PHASE 1 - Foundation:** Project setup, Firebase config, auth, role-based routing, 4 colored dashboards, full Firestore data model, complete server-side security rules, and seed script with 4 demo accounts.
- [x] **PHASE 2 - Admin Setup (C1):** Ordered administrative setup wizard (departments, rooms, subjects, faculty profiles, user accounts, permissions), plus the *"Setup Incomplete"* banner on Faculty Finder.
- [x] **PHASE 3 - Faculty Finder (C2):** Live faculty status broadcasting, Path 1 Virtual Queue with real-time tokens & calling alerts, Path 2 Consultation Appointments with double-booking prevention, post-meeting feedback, and notification events.
- [x] **PHASE 4 - Complaints (Identity Hidden):** Anonymous submission with cryptographic random aliases (`Student-XXXX`), isolated `complaint_identity_vault`, audited identity access with recorded reasons, 24-hour SLA auto-escalation to Principal, public board with 1 reaction per user, and staff work order resolution workflow.
- [x] **PHASE 5 - Rulebook Chatbot:** Admin rulebook text ingestion and section splitting, side-by-side sandbox tester, versioning & rollback, multilingual answer synthesis (English, Hindi, Hinglish), clickable source citations, strict out-of-rulebook fallback with office contacts, and unanswered question logging.
- [x] **PHASE 6 - KT Module:** Admin CSV result ingestion and preview, candidate flagging, study material moderation (Faculty upload &rarr; Admin approve &rarr; Student view), supplementary timetable publisher, and student private result view.
- [x] **PHASE 7 - Polish:** Real-time notifications inbox with drawer & unread counter, executive analytics dashboard (complaint resolution times, queue metrics, chatbot accuracy, KT clearance rate), append-only audit log viewer with role filters and payload inspector, and role-access compliance matrix.

---

## 🧪 Role-Access Test Checklist

| Role Under Test | Action to Validate | Expected Result | Pass / Fail |
|---|---|---|:---:|
| **Student** | Access `/admin` or `/faculty` directly in browser URL | Blocked by route guard; shows **403 Access Denied** | ✅ Pass |
| **Student** | Submit complaint with photo attachment | Generates random alias (e.g. `Student-4A1E`); true ID stored in vault only | ✅ Pass |
| **Student** | Attempt to view other students' KT marks | Query blocked by rule: `resource.data.studentId == request.auth.uid` | ✅ Pass |
| **Student** | Join virtual queue of an Available faculty member | Receives Token #; cannot join another queue simultaneously | ✅ Pass |
| **Faculty** | Change status from Available to Busy with cabin room | Broadcasts live; student screen updates in real time | ✅ Pass |
| **Faculty** | Upload supplementary examination study notes | Saved with status `PENDING`; hidden from students until Admin approves | ✅ Pass |
| **Staff** | View complaints list in Staff dashboard | Only sees complaints assigned to maintenance staff; alias visible, no real identity | ✅ Pass |
| **Staff** | Post progress update and resolve work order | Uploads photo proof; updates status to `RESOLVED` | ✅ Pass |
| **Admin** | View real student identity behind a complaint | Prompted for mandatory audited reason; view logged in `identity_access_log` | ✅ Pass |
| **Admin** | Ingest KT CSV results & publish timetable | Computes candidates with &ge;1 fail; notifies students | ✅ Pass |

---

## ⚠️ Known Limitations

1. **No External SMS / Push Notifications:** Uses an in-app real-time notification drawer (`notifications` collection). Web Push (FCM) or SMS gateways (e.g. Twilio) are not connected.
2. **Client-Side 24-Hour SLA Timer:** Complaint escalation triggers via client-side timestamp calculations upon view. In production, a scheduled Cloud Function (cron job) should run hourly.
3. **PWA vs. Native Mobile Binary:** Runs as a responsive Progressive Web App with service worker support. Native iOS/Android binaries (via Capacitor or React Native) are not included.
4. **Mock File Storage:** File uploads (complaint photos and study PDFs) store simulated data URLs when live Firebase Storage buckets are not attached.

---

## 🔧 Troubleshooting

### 1. Firebase Permission Denied (`Missing or insufficient permissions`)
- **Cause:** Firestore security rules are blocking the request because the user's role is not registered or the collection rule forbids the action.
- **Fix:** Ensure the authenticated user exists in the `users` collection. In demo mode, use the **Switch Role** menu to seed the user record.

### 2. Role Redirect Loop on Login
- **Cause:** Local storage contains an outdated cached user object without a valid `role` property (`STUDENT`, `ADMIN`, `STAFF`, `FACULTY`).
- **Fix:** Click **Logout** in the top navigation bar or run `localStorage.clear()` in the browser developer console, then sign in with `admin@demo.edu` and OTP `123456`.

### 3. Missing Firestore Composite Index
- **Cause:** Complex queries with multiple `where` clauses and `orderBy` require composite indexes.
- **Fix:** Open the Firebase Console link generated in the browser developer console error log to create the required index with a single click.

### 4. Gemini API Key Error (`API key not valid`)
- **Cause:** `VITE_GEMINI_API_KEY` is either missing, has expired, or has strict referrer restrictions.
- **Fix:** CampusMitra includes a built-in fallback semantic matching engine. If the key is omitted or invalid, the chatbot automatically uses the grounded semantic engine without failing.

---

## 🔮 Future Improvements

1. **Production Identity Vault with Cloud KMS:** Implement envelope encryption with Google Cloud Key Management Service (Cloud KMS) where decryption keys are held in hardware security modules (HSM).
2. **Scheduled Cloud Functions:** Add automated backend jobs for 24-hour complaint escalation and morning queue token resets.
3. **Production SMS/Email OTP:** Integrate Twilio or Firebase Phone Auth for multi-factor SMS verification.
4. **Vector Search for Rulebook:** Deploy a vector embedding database (e.g. pgvector or Firestore Vector Search) for advanced semantic retrieval across large PDFs.
5. **Native Mobile Shell:** Package the application with Capacitor or React Native for native app store distribution.

---

*Developed for the CampusMitra College Campus Platform Initiative.*
