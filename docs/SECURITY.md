# Security

This note covers how Cuspyd protects accounts, payments and student data, what
the December 2026 review found and fixed, and what to check before going live.

## How access works

- **Students** log in with a 6-digit code emailed to them; there are no
  passwords. Sessions live on the server: a random 32-byte token in an
  `httpOnly`, `SameSite=Lax` cookie, stored only as a SHA-256 hash. Logging out,
  suspending an account or changing an admin's role ends their sessions at once.
- **Admins** have a **role**, and a role is a list of **permissions** (see
  `backend/src/lib/permissions.js`). Every admin API checks the exact permission
  it needs; the UI only hides what the server would refuse anyway.
  - *Owner* always has every permission and can't be edited.
  - Nobody can grant a permission they don't have, change their own role, or
    remove the last owner.
  - Without `students.pii`, emails and phone numbers are masked (`r•••n@gmail.com`,
    `+91 ••••••3210`) in lists, detail pages and exports.
- **Exports** (students, orders, leads, audit log) each need their own
  `*.export` permission **and** a fresh email-code check within the last 15
  minutes (step-up authentication). They are limited to 10 per hour per admin and
  50,000 rows each, are never cached, neutralise spreadsheet formulas, and are
  written to the audit log with the filters used and the row count.
- **Every admin change** is written to the audit log with who, what and the
  before/after values.

## Review findings (December 2026) and fixes

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | Critical | During the move to permissions, old role checks briefly ignored their arguments, so any admin could reach every admin API (local development only, never deployed). | All admin routes use `requirePermission(…)`. The old helper now refuses arguments, so a missed call fails at startup. Tests cover each role. |
| 2 | Critical | Role management needed guards against privilege escalation. | You can't grant permissions you lack; the owner role is fixed; you can't edit your own role; the last owner can't be removed. All are tested. |
| 3 | High | Production safety depended on `NODE_ENV`. A forgotten setting meant free "simulated" payments, logged codes and a weak code secret. | Payment simulation needs an explicit `PAYMENTS_SIMULATED=1` and is refused in production and on any `https://` site. The API won't start in production without a strong `OTP_SECRET`, all three Razorpay keys, `SMTP_HOST` and an https `APP_URL`. |
| 4 | High | Parallel wrong guesses could exceed the 5-attempt limit on a code. | Each guess reserves an attempt atomically before the comparison. Failed guesses are also capped at 20 per email per day. |
| 5 | High | Tests could be gamed: no server-side timer, and answers shown after one attempt could be reused for a perfect score. | The timer is enforced on the server (60 s grace); late submissions score nothing; only answers to the test's own questions are stored; the leaderboard ranks each student's **first** attempt. |
| 6 | Medium | Login revealed whether an email had an account (cooldown status and timing). | `login/start` answers identically either way and sends mail in the background. "No account" emails are limited to one per address per hour. Signup still says "account exists", which is a deliberate UX choice. |
| 7 | Medium | Rate limits were per IP and shared, so one college network could lock everyone out. | Requesting a code and entering one have separate limits; entering is keyed by IP and email. Production warns if `TRUST_PROXY` is off. |
| 8 | Medium | Re-authentication reused login codes. | It has its own code type, bound to the session that asked for it. |
| 9 | Medium | The dashboard showed revenue and buyer emails to every admin. | Revenue needs `analytics.view`; emails need `students.pii`. |
| 10 | Medium | The leads CSV export had no permission check, step-up or audit entry. | Replaced by the secure exports described above. |
| 11 | Medium | Video links accepted any URL scheme. | `https` only, from YouTube, Vimeo, Bunny or hosts listed in `VIDEO_CDN_HOSTS`. The player also rejects anything else. |
| 12 | Low | The free daily MCQ cap was check-then-insert, and "today" used server time. | Serialised per student with an advisory lock; all dates use `APP_TIMEZONE` (default `Asia/Kolkata`) in both Node and Postgres. |
| 13 | Low | `?next=` accepted `/\evil.com`. | It now accepts only same-site paths without backslashes or control characters. |
| 14 | Low | Partial refunds revoked the whole plan. | Only full refunds revoke access; partial ones are logged for review. |
| 15–17 | Low | Unbounded growth and missing indexes; checkout order spam; PDF filename encoding. | A cleanup runs every 6 hours (expired codes and sessions, abandoned orders). Indexes added for tests, paid orders and notes files. Order creation is limited to 20 per hour per student. Proper `filename*` encoding. |

`npm audit --omit=dev` reports no known vulnerabilities in either the backend or
the frontend.

## Before going live

1. Set `NODE_ENV=production`, a random `OTP_SECRET` (`openssl rand -hex 32`),
   `APP_URL=https://…`, `APP_ORIGINS`, the SMTP settings and all three Razorpay
   keys. The API refuses to start if any of these are missing or unsafe.
2. Run the API behind a reverse proxy that terminates TLS, and set
   `TRUST_PROXY=1`. Serve the site and the API from the **same domain** so the
   login cookie stays first-party.
3. Add the security headers below at the proxy. The API already sends its own
   (`helmet`).
4. Create the first owner from the server shell
   (`npm run admin:create -- you@company.com "Your Name" owner`), then add
   everyone else from **Team** with the narrowest role that works for them.
5. Back up the Postgres database and `STORAGE_DIR` (uploaded PDFs).

### Example nginx config

```nginx
server {
  listen 443 ssl http2;
  server_name cuspyd.example.com;
  # ssl_certificate … ; ssl_certificate_key … ;

  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  add_header X-Content-Type-Options nosniff always;
  add_header Referrer-Policy strict-origin-when-cross-origin always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
  add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://checkout.razorpay.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://images.unsplash.com https://images.pexels.com; font-src 'self'; connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com; frame-src https://api.razorpay.com https://www.youtube-nocookie.com https://player.vimeo.com https://iframe.mediadelivery.net; media-src 'self' https:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;

  root /srv/cuspyd/frontend/dist;
  location / { try_files $uri /index.html; }
  location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }

  location /api/ {
    proxy_pass http://127.0.0.1:8200;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 55m; # PDF uploads are capped at 50 MB by the API
  }
}
```

## Known limits and next steps

- **Rate limits are kept in memory.** Running more than one API instance needs a
  shared store, such as `rate-limit-postgresql` or Redis.
- **Videos are embeds.** For paid video protection, switch Bunny Stream to
  token-authenticated URLs.
- **Uploaded PDFs are on local disk.** For multi-server or container hosting,
  move them to S3-compatible storage (`lib/storage.js` has the interface).
