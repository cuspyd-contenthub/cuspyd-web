# Cuspyd platform: architecture

This document covers the move from a marketing page to a learning platform:
student accounts, track-based access (BDS or MDS), a free tier, paid plans
through Razorpay, and an admin portal. The landing page keeps its UI; the new
screens use the same design system.

## 1. Goals and non-goals

**Goals (first release)**

- Students sign up and log in with an email OTP. No passwords.
- At signup a student chooses BDS (with their year) or NEET MDS / NExT. That
  choice decides which courses they see.
- Free users can open lessons marked free. Everything else is locked until a
  plan covering it is bought.
- Plans are bought through Razorpay. Payment unlocks the plan straight away and
  for a fixed period: one month or one year.
- A full LMS: courses → subjects → chapters → lessons. Lessons are videos, notes
  (PDF), MCQ sets, flashcard decks and timed tests with a leaderboard.
- An admin portal for content, students, plans and payments, with an audit log.

**Not in this release**

- Auto-renewing subscriptions (Razorpay Subscriptions). Plans are one-off
  purchases of 1 or 12 months, and a renewal extends from the current end date.
  Auto-renew can be added later without changing the access model.
- DRM or signed video URLs. Videos are embeds (Bunny Stream, Vimeo or unlisted
  YouTube), and the server only reveals the embed URL to entitled students.
  Bunny token authentication is the next step if leaking becomes a problem.
- Mobile apps. The API is designed to serve them later; a bearer-token session
  works alongside the browser cookie.

## 2. System overview

```
Browser ──► frontend (Vite/React SPA)
              │  /, /login, /signup          public
              │  /app/*                      students
              │  /admin/*                    admins (separate code chunk)
              ▼
            /api ──► backend (Express 5, Node 22)
                       ├─ PostgreSQL 16   (Drizzle ORM, SQL migrations)
                       ├─ SMTP            (OTP and receipt emails; Mailpit in dev)
                       ├─ Razorpay        (orders, checkout, webhooks)
                       └─ File storage    (local disk in dev, S3-compatible in prod)
```

There is one SPA for all three areas. The admin area is lazy-loaded, so students
never download admin code. In production a reverse proxy serves the SPA and
forwards `/api` to the backend, so the site and API share an origin. That keeps
cookies first-party and needs no CORS.

## 3. Identity and access

### 3.1 Email OTP

| Rule | Value |
|---|---|
| Code | 6 digits from `crypto.randomInt` |
| Storage | HMAC-SHA256 of the email and code under `OTP_SECRET`; plain codes are never stored |
| Lifetime | 10 minutes |
| Wrong attempts | 5 per code, after which the code is burned |
| Resend | 60-second cooldown, at most 5 codes per email per hour |
| IP limit | 30 OTP requests per IP per 15 minutes |

**Signup:** the student enters name, email, phone (optional) and what they're
preparing for, and receives a code. Entering the code creates the account, which
proves the email is real. The account does not exist until the code is verified.

**Login:** the student enters their email and receives a code. To avoid
revealing which emails are registered, the response is always "check your
inbox". If no account exists, that email says so and links to signup.

### 3.2 Sessions

- A random 32-byte token sits in an `httpOnly`, `SameSite=Lax` cookie
  (`Secure` in production). The database stores only its SHA-256.
- Student sessions last 30 days, sliding. Admin sessions last 12 hours.
- Sessions live server-side, so logout, "log out everywhere" and admin
  suspension take effect immediately.
- CSRF protection: SameSite=Lax, and every state-changing request must carry an
  `Origin` from the allow-list.

### 3.3 Roles

| Role | Can do |
|---|---|
| `student` | Use `/app` within their track and entitlements |
| `support` (admin) | View students, orders and leads; grant or revoke access; suspend accounts |
| `content` (admin) | Manage courses, lessons, questions, flashcards and uploads |
| `admin` | Everything above, plus plans, prices and settings |
| `owner` | Everything, plus managing other admins |

Every admin write goes to an `audit_logs` row: who, what, before and after.

The first owner is created from the command line
(`npm run admin:create -- you@example.com "Your Name"`), never through the UI.

### 3.4 Tracks and the access rule

At signup the student picks one track:

- **BDS**, with their year (1st, 2nd, 3rd or Final). They see the four BDS year
  courses, their own year first.
- **NEET MDS / NExT.** They see the MDS course and can browse BDS courses as
  revision.

An admin can change a student's track; the student cannot change it alone.

**A lesson is accessible** if the student's track can see the lesson's course
and either:

1. the lesson is marked **free**, or
2. the student has an **active entitlement** whose plan covers the course and
   unlocks that lesson type (video, notes, MCQs, flashcards, tests).

This check runs on the server for every lesson, file and test request. Locked
lessons still appear in the syllabus, with a lock and an upgrade prompt, but
their content is never sent.

The free tier is controlled in two places. Admins mark individual lessons free,
and a setting caps the free MCQs a student can answer per day (default 20).

## 4. Plans, payments and entitlements

### 4.1 Plans

The admin manages plans, which seed from today's pricing section. The landing
page reads them from the API, so prices change without a deploy.

| Plan | Covers | Monthly / annual |
|---|---|---|
| BDS Foundation | The student's own BDS year | ₹599 / ₹4,499 |
| BDS All-Access Pro | All four BDS years | ₹899 / ₹6,999 |
| NEET MDS & NExT Elite | MDS plus all BDS years | ₹1,299 / ₹9,999 |

Each plan stores:
- the BDS years it covers: none, the buyer's own year, or all;
- whether it covers MDS;
- which lesson types it unlocks;
- both prices, in paise;
- the marketing bullet points.

### 4.2 Checkout flow

```
Student ─ choose plan ─► POST /api/checkout/orders
                           creates an orders row and a Razorpay order
         ◄─ { keyId, razorpayOrderId, amount } ─
Student ─ Razorpay Checkout (UPI / card / netbanking) ─► Razorpay
Student ─ success callback ─► POST /api/checkout/verify   (signature check)
Razorpay ─ webhook payment.captured / order.paid ─► POST /api/webhooks/razorpay
                                                     (raw-body signature check)
```

The success callback and the webhook both call one idempotent `fulfillOrder`.
It marks the order paid and creates or extends the entitlement in a single
transaction. Whichever arrives first wins; the second does nothing. The webhook
is the safety net when the browser closes mid-payment.

`payment.failed` marks the order failed. `refund.processed` marks it refunded
and ends the entitlement it created.

An entitlement's start is the later of now and the student's current entitlement
end for the same plan. Renewing early therefore never loses days.

Admins can also grant access by hand ("complimentary 3 months"); these grants
are recorded with `source=admin_grant`.

**Dev mode.** Without Razorpay keys, and never in production, checkout shows a
"simulate payment" dialog that runs the same `fulfillOrder` path. Real test keys
switch on the real Checkout without code changes.

## 5. LMS content model

```
course (track: bds or mds; bds_year 1–4 for BDS)
 └─ subject
     └─ chapter
         └─ lesson (type, title, is_free, published, sort)
              ├─ video       → provider, embed URL, duration
              ├─ notes       → uploaded PDF (streamed only to entitled users)
              ├─ mcq_set     → questions (4 options, answer, explanation)
              ├─ flashcards  → cards (question, answer title, key points)
              └─ test        → questions, plus duration and negative marking
```

Student progress is tracked as:
- lesson completion, and the video position;
- each MCQ answer, which feeds weak-topic stats;
- test attempts (score, correct, wrong, time), which feed the per-test
  leaderboard.

The seed data turns the landing-page demos into real content: the Dental
Materials handbook as notes, the sample MCQs and flashcards, and a sample test.
A fresh install therefore works end to end.

## 6. Data model (PostgreSQL)

| Table | Holds |
|---|---|
| `users` | email (unique), name, phone, role, admin_role, track, bds_year, status, email_verified_at, last_login_at |
| `otp_codes` | email, purpose (login or signup), code_hash, payload (signup details), attempts, expires_at, consumed_at |
| `sessions` | token_hash, user_id, expires_at, last_seen_at, ip, user_agent, revoked_at |
| `courses` / `subjects` / `chapters` / `lessons` | The syllabus tree; a `lessons.data` jsonb holds the type-specific fields |
| `questions` / `flashcards` | Belong to a lesson |
| `files` | Uploaded PDFs: storage key, name, size, mime, uploaded_by |
| `lesson_progress` / `question_attempts` / `test_attempts` | Student activity |
| `plans` | Coverage, unlocks, prices, bullets, popular flag, active flag, sort order |
| `orders` | user, plan, billing, amount, Razorpay ids, status, paid_at |
| `entitlements` | user, plan, order, source, bds_year (for one-year plans), starts_at, ends_at, status, granted_by |
| `leads` | Landing-page sign-ups (kept from today) |
| `settings` | Key/value settings such as the free MCQ limit |
| `audit_logs` | actor, action, entity, entity_id, before/after jsonb, created_at |

Money is stored in integer paise, and timestamps are `timestamptz`. Drizzle
generates migrations as SQL files kept in the repo.

## 7. API surface

**Public**

| Route | Purpose |
|---|---|
| `GET /api/plans` | Active plans |
| `POST /api/leads` | Landing-page lead capture |
| `POST /api/auth/signup/start`, `/signup/verify` | Signup |
| `POST /api/auth/login/start`, `/login/verify` | Login |
| `POST /api/auth/logout` | Log out |
| `GET /api/auth/me` | The current user |

**Student** (logged in)

| Route | Purpose |
|---|---|
| `GET /api/me/dashboard` | Track, entitlements, progress, continue-learning |
| `GET /api/courses`, `/courses/:slug` | The syllabus with lock state per lesson |
| `GET /api/lessons/:id` | Lesson content; `402` when locked |
| `POST /api/lessons/:id/progress` | Completion and video position |
| `POST /api/questions/:id/answer` | Answer one practice MCQ |
| `POST /api/tests/:lessonId/attempts`, `PUT …/:attemptId` | Start and submit a test |
| `GET /api/tests/:lessonId/leaderboard` | Test leaderboard |
| `GET /api/files/:id` | Notes PDF, streamed after the access check |
| `POST /api/checkout/orders`, `/checkout/verify` | Buying a plan |
| `GET /api/me/orders`, `PATCH /api/me/profile` | Account |
| `GET /api/me/sessions`, `DELETE /api/me/sessions` | Sessions, including log-out-everywhere |

**Webhook:** `POST /api/webhooks/razorpay`.

**Admin** (`/api/admin/*`, by role)

| Area | Covers |
|---|---|
| Dashboard | Sign-ups, active paid students, revenue, conversion, 30-day charts |
| Students | Search and filter; detail; change track; grant or revoke access; suspend; end sessions |
| Content | CRUD for the course → subject → chapter → lesson tree; reordering; question and flashcard editors; PDF upload; publish/unpublish |
| Plans | CRUD and activation |
| Orders | List and filter; detail with Razorpay ids |
| Leads | List and filter; CSV export |
| Settings | Free-tier limits |
| Admin users | Invite, change role, remove (owner only) |
| Audit log | Every admin write |

## 8. Frontend structure

```
src/
  app/router.jsx            routes, lazy admin chunk, auth guards
  lib/api.js, lib/auth.jsx  fetch wrapper, AuthProvider/useAuth, query keys
  pages/
    LandingPage.jsx         unchanged UI; CTAs now lead into signup
    auth/                   Login, Signup (OTP steps), shared AuthLayout
    student/                Dashboard, Course, Lesson (players by type), Plans/checkout, Account
    admin/                  Layout, Dashboard, Students, Content, Plans, Orders, Leads, Settings, Admins, Audit
  components/student/…      players reuse the landing demos' look (video, notes flip, MCQ, flashcards, leaderboard)
  components/admin/…        DataTable, forms, editors
```

UX decisions:

- The landing page's "Start free trial" dialog becomes the signup: the same
  fields, then an OTP step. "I'm preparing for" maps directly onto track and
  year. "Choose plan" leads through signup into checkout for that plan.
  "Hands-on program" stays a lead form.
- The header shows **Log in** for visitors and **Dashboard** for logged-in
  students.
- The student lesson screens reuse the demo components' visual language: same
  cards, radii, brand blues and type.
- The admin portal uses the same tokens in a denser layout: a sidebar, tables
  and forms.

## 9. Security checklist

- OTP hashing, attempt limits and rate limits as in §3.1. Sessions are
  server-side and revocable.
- Authorisation runs on every request on the server. The UI only hides what the
  server already refuses.
- Razorpay: both callback and webhook signatures are verified. Amounts always
  come from the database, never the client. Fulfilment is idempotent.
- Uploads accept PDF only, up to 50 MB, with random storage keys. Files are
  never served from a public folder.
- `helmet` headers, JSON body limits, zod validation on every input, and
  parameterised SQL through Drizzle.
- An audit log for every admin action. Admins are created only through the CLI
  or by an owner.
- Personal data (email, phone) is visible only to admins; no logs carry OTPs in
  production.

## 10. Local development

`docker compose up -d` starts PostgreSQL (`localhost:55470`) and Mailpit, a fake
inbox (SMTP `localhost:11025`, web UI http://localhost:18025). OTP emails arrive
in the Mailpit inbox. `npm run dev` starts the API on `:8200` and the site on
`:5173`. `npm run db:migrate && npm run db:seed` prepares the database.

## 11. Delivery phases

1. **Foundation:** Postgres, migrations, seed, auth (OTP, sessions, roles), the
   access rule, plans API. *Backend tests for auth and access.*
2. **Student app:** signup and login screens, dashboard, syllabus with locks,
   the five lesson players, progress, tests and leaderboard.
3. **Payments:** Razorpay orders, verify, webhook, entitlements, dev-mode
   simulator, account and order history. *Tests for signatures and
   idempotency.*
4. **Admin portal:** dashboard, students, content editor, plans, orders, leads,
   settings, admins, audit log.
5. **Hardening:** an end-to-end browser run of signup → free lesson → locked
   lesson → pay → unlocked; production config notes.
