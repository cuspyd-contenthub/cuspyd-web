# Cuspyd

Cuspyd is a dental prep platform. It has three parts:

- **The landing page** shows plans and pricing that are loaded from the API.
- **The student app** has email-OTP signup and login. Each student is on a
  BDS-year or NEET MDS track, and the app holds video lectures, PDF notes, MCQ
  practice, flashcards and timed tests with leaderboards. Students get a free
  tier and pay for plans through Razorpay.
- **The admin portal** covers students, access grants, content, plans, orders,
  leads, settings, admin roles and an audit log.

```
cuspyd/
├── frontend/          Vite + React 19 + Tailwind CSS v4 + shadcn/ui (Base UI)
├── backend/           Express 5 + PostgreSQL (Drizzle ORM) + Nodemailer + Razorpay
├── docs/ARCHITECTURE.md   Design: access rules, payments, data model
├── docs/SECURITY.md       Roles & permissions, exports, review findings, go-live checklist
└── docker-compose.yml     Local PostgreSQL and Mailpit (a fake inbox for OTP emails)
```

## Run it locally

You need Node 22 or newer and Docker.

```bash
cp backend/.env.example backend/.env    # then set OTP_SECRET (openssl rand -hex 32)
npm run setup                           # installs, starts Postgres + Mailpit, migrates, seeds
npm run admin:create -- you@example.com "Your Name" owner
npm run dev                             # API on :8200, site on http://localhost:5173
```

| URL | What it is |
|---|---|
| http://localhost:5173 | The site: landing page, `/signup`, `/login`, `/app` (students), `/admin` |
| http://localhost:18025 | Mailpit inbox, where every OTP and receipt email lands in development |

In development the OTP is also printed in the API console.

Payments run in **simulated mode** in development (`PAYMENTS_SIMULATED=1` in
`backend/.env`). Checkout then shows a "test payment" dialog, and the plan
unlocks the same way a real payment would unlock it. Simulation is refused in
production and on any https site.

The seed creates the three plans from the landing page and five courses: BDS
years 1–4 and NEET MDS. Each course has free and paid lessons of every type,
built from the landing-page demos. The video lessons use a short public-domain
sample clip as a placeholder.

Other commands: `npm test` runs the backend tests (they use the `cuspyd_test`
database), `npm run build` builds the frontend, and `npm run services` starts
Postgres and Mailpit again after a reboot.

## How access works

- At signup a student picks **"I'm preparing for"**: a BDS year or NEET MDS /
  NExT. That choice sets their track. BDS students see the BDS year courses,
  their own year first. MDS students see the MDS course, plus BDS courses for
  revision. Only an admin can change a track.
- **Free tier:** lessons an admin marks *Free* are open to everyone on the
  track. Practice MCQs are capped at 20 a day; admins change this under
  Settings.
- **Plans** unlock everything they cover, for 30 days or a year:
  - BDS Foundation: the student's own BDS year.
  - BDS All-Access Pro: all four BDS years.
  - NEET MDS & NExT Elite: MDS and all four BDS years.
  Renewing early extends access from the current end date.
- The server enforces all of this. Locked lessons appear in the syllabus, but
  their content and files are never sent to a student who can't open them.

Full details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Admin portal (`/admin`)

Access is managed with **roles**. A role is a named set of permissions, such as
"view students", "grant plans", "export orders" or "edit content". Owners
create and edit roles under **Team → Roles**, and give each admin a role under
**Team → Members**.

| Built-in role | Can use |
|---|---|
| Owner | Everything, including the team and roles. Can't be edited. |
| Admin | Everything except managing the team and roles |
| Support | Students (create, edit, grant access, suspend), orders and leads |
| Content | Courses, lessons, questions, flashcards and PDF uploads |

Add custom roles for anything in between. For example, a *Counsellor* who sees
students and grants plans but can't export.

The rules that protect access:
- Nobody can grant a permission they don't hold.
- Nobody can change their own role.
- The last owner can't be removed.
- Without the "see full email and phone" permission, contact details are masked.

The portal also includes:
- **Filters** on every list: track, BDS year, plan, paid/free, activity, dates,
  amounts and more. Filters are kept in the URL, so a filtered view can be
  bookmarked or shared.
- **Student profiles** created by admins, with an optional plan and a welcome
  email.
- **Management dashboard:** a date range compared with the previous period,
  revenue by plan and track, active learners, the sign-up → paid funnel,
  renewals due, top lessons and weak subjects.
- **Secure CSV exports.** Each needs a permission and a fresh email-code check.
  They're capped, and recorded in the audit log.

The first owner is created from the command line with `npm run admin:create`.
Every admin change is recorded in the audit log. See
[docs/SECURITY.md](docs/SECURITY.md) for details.

## Going live

1. **Database:** a managed PostgreSQL such as Neon, Supabase or RDS. Set
   `DATABASE_URL`. Migrations run automatically when the API starts.
2. **Email:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`,
   `SMTP_PASS` and `MAIL_FROM` for your provider (Google Workspace, Zoho, SES,
   Brevo and others). Use a domain with SPF and DKIM set up, or OTP emails will
   land in spam.
3. **Razorpay:** set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. In the
   Razorpay dashboard, add a webhook to `https://<your-domain>/api/webhooks/razorpay`
   for the `payment.captured`, `order.paid`, `payment.failed` and
   `refund.processed` events, and set its secret as `RAZORPAY_WEBHOOK_SECRET`.
   Test keys (`rzp_test_…`) work end to end before you go live.
4. **Backend config:** set `NODE_ENV=production`, a random `OTP_SECRET` of at
   least 32 characters, `APP_URL` (https) and `APP_ORIGINS`, and `TRUST_PROXY=1`
   behind a reverse proxy. The API refuses to start in production if a required
   setting is missing or unsafe. Never set `PAYMENTS_SIMULATED` in production.
   If you host video files on your own CDN, list its hosts in `VIDEO_CDN_HOSTS`.
5. **Files:** uploaded PDFs go to `STORAGE_DIR`. Put it on a persistent disk and
   back it up.
6. **Deploy:** run `npm run build`, serve `frontend/dist` as static files, and
   have your reverse proxy send `/api/*` to the backend (`npm start --prefix backend`).
   Serving both from one domain keeps the login cookie first-party.

All backend settings are documented in
[backend/.env.example](backend/.env.example).
