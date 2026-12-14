# New Fintech Brand — six-plan USDT fintech demo

A full-stack finance-platform prototype built from the supplied `NEW FINTECH BRAND.docx`
blueprint: marketing site, day-wise interest calculator, investor dashboard, deposits,
withdrawals, a simulated monthly interest ledger, and an admin console.

The client is **React 18 + Vite**; the API is **Express + SQLite**. Balances, sessions and
ledger entries live on the server, so the browser never decides how much money exists.
The original visual design is preserved in `client/src/styles/main.css`.

> ⚠️ **This is a simulation.** No real money is accepted, no real returns are paid, and no
> on-chain transfer takes place. The 5% and 7% monthly rates are proposed commercial terms,
> not live deposit products. See [Legal & compliance](#legal--compliance).

> **Currency:** all amounts are stored as integer **USDT cents** and displayed in **USDT**.
> The app fetches the live **USDT → INR** price from CoinGecko through the API (cached for
> 15 minutes) and falls back to the **₹92.38** reference rate. The default ₹100,000 example
> appears as roughly **1,082.49 USDT**.

---

## The six proposed plans

| Plan | Proposed rate | Deposit band | Lock-in | Withdrawals |
| --- | --- | --- | --- | --- |
| **Flexible** | **5% per month** | Global min–max | None | Request anytime (admin review) |
| **Starter 5%** | **5% per month** | **100–500 USDT** | None | Request anytime (admin review) |
| **Starter 7%** | **7% per month** | **100–500 USDT** | None | Request anytime (admin review) |
| **Growth 5%** | **5% per month** | **500–1,000 USDT** | None | Request anytime (admin review) |
| **Growth 7%** | **7% per month** | **500–1,000 USDT** | None | Request anytime (admin review) |
| **Locked** | **7% per month** | Global min–max | **365 days** | Blocked until maturity; monthly simple payout |

Bands and rates are editable in the admin console. All six products remain approval-gated in
the copy: a real launch needs the required regulatory approvals, partner agreements and legal
disclosures.

---

## Architecture at a glance

```
client/                     React 18 single-page app (Vite)
  index.html                SPA entry, fonts, meta
  public/assets/images/     static images
  src/
    app/App.jsx             QueryClient, HashRouter, route table, guards
    api/client.js           fetch wrapper: cookies + CSRF header
    context/                session/config/rate provider + useApp hook
    components/             Header, Footer, Guards, TxRow, Icon, ErrorBoundary
      ui/                   Button, Card, Field, Badge, Modal, Spinner, EmptyState, PageHead
      feedback/             toast stack + confirm dialog hosts
    features/
      landing/ plans/ auth/ dashboard/ wallet/
      deposits/ withdrawals/ transactions/ calculator/ admin/
    lib/                    format, plan + calculator helpers, tx metadata
    styles/main.css         unchanged design system
server/
  src/
    app.js                  Express app factory (also serves dist/ in production)
    index.js                bootstrap: db, migrations, seed, listen, graceful shutdown
    config/                 env schema (Zod), logger (pino)
    db/                     DatabaseSync wrapper, migrations, demo seed
    middleware/             security headers, sessions, CSRF, rate limits, errors
    modules/                auth, users, transactions, settings, rate,
                            deposits, withdrawals, wallet, admin
    utils/                  crypto, dates, text, HTTP helpers
shared/
  constants.js              plan IDs, defaults, cookie/CSRF names, fallback rate
  money.js                  integer-cent helpers, plan rates and ranges
  calc.js                   pure actual/365 calculator + CSV builders
test/                       Vitest suites (unit + API) and isolation setup
```

`shared/` is imported by both the server and the client, so a plan rate or money rule cannot
drift between the API and the UI.

---

## Quick start

Requires **Node.js 22.5+** (the server uses the built-in `node:sqlite` module). Node 24 is
recommended and used in CI.

```powershell
npm install
npm run dev
```

`npm run dev` starts both processes:

- API: <http://localhost:4000>
- Web: <http://localhost:5173> (proxies `/api` to the API)

On Windows you can also run:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API + Vite dev server together |
| `npm run dev:api` | API only, with `node --watch` |
| `npm run dev:web` | Vite dev server only |
| `npm run build` | Production client build into `dist/` |
| `npm start` | Serve API **and** the built client on `PORT` (default 4000) |
| `npm run preview` | Preview the build with Vite (proxying the API) |
| `npm test` | Run the Vitest suites once |
| `npm run test:watch` | Watch mode |
| `npm run lint` | ESLint (React, hooks, no `dangerouslySetInnerHTML`) |
| `npm run db:reset` | Delete and re-create the local SQLite database |

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Investor | `investor@newfintechbrand.demo` | `Investor123!` |
| Admin | `admin@newfintechbrand.demo` | `Admin123!` |

Seeding is controlled by `SEED_DEMO` (defaults to `true` outside production). The investor
account is pre-seeded with a balance and transaction history. **Reset demo data** in the admin
console restores everything.

---

## Routes

| Route | Page |
| --- | --- |
| `/` | Landing page + quick estimate |
| `/plans` | Plan comparison, available to guests |
| `/login` | Sign in / sign up |
| `/calculator` | Day-wise interest calculator |
| `/wallet` | Wallet top-ups and card-fee preview |
| `/dashboard` | Investor dashboard (signed in) |
| `/deposit` | Deposit flow + plan selection (signed in) |
| `/withdraw` | Withdrawal request + payout details (signed in) |
| `/transactions` | Filterable activity ledger (signed in) |
| `/admin` | Admin console (admin role only) |

The app uses `HashRouter`, so links look like `http://localhost:5173/#/dashboard` and deep
links keep working when `dist/` is served by any static host or Express.

---

## Money and interest rules

- **Storage:** integer USDT cents in SQLite (`amount_cents`, `balance_cents`, …). No floating
  point arithmetic touches balances.
- **Day count:** actual days ÷ **365**.
- **Daily rate:** `monthlyRatePct ÷ 100 × 12 ÷ 365`.
- **Simple interest:** `principal × dailyRate × days`; interest is paid out, not reinvested.
- **Monthly compound:** available on no-lock-in plans; interest is capitalised at 12 equal
  monthly rests per year (`365 ÷ 12 = 30.4167` days).
- **Locked plan:** simple interest only, paid monthly. Each monthly anniversary pays
  `principal × monthly rate`; paid-out interest is never added back.
- **Effective return:** `totalInterest ÷ principal × 100`.
- **Credit cards:** a **2% service charge** is deducted before crediting (configurable).
- **Withdrawals:** amount is placed on hold immediately; approval completes it, rejection
  refunds it.

Example (365 days, 1,000 USDT):

| Plan | Mode | Monthly payout | Total interest | Maturity value |
| --- | --- | --- | --- | --- |
| 5% flexible | Simple | 50.00 USDT equivalent | 600.00 USDT | 1,600.00 USDT |
| 5% flexible | Monthly compound | — | 795.86 USDT | 1,795.86 USDT |
| 7% locked | Simple monthly payout | 70.00 USDT | 840.00 USDT | 1,840.00 USDT |

These figures are illustrations, not promises.

---

## API

All responses use `{ data }` on success and `{ error: { code, message, details? } }` on
failure. Authentication is a `HttpOnly` session cookie; every state-changing request also
sends an `X-CSRF-Token` header obtained from `GET /api/auth/session`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness + uptime |
| `GET` | `/api/config` | Public platform configuration (cents) |
| `GET` | `/api/rate` | Live USDT→INR rate (`?refresh=true` bypasses cache) |
| `POST` | `/api/auth/register` | Create an investor account |
| `POST` | `/api/auth/login` | Sign in, sets session cookie |
| `POST` | `/api/auth/logout` | Revoke the session |
| `GET` | `/api/auth/session` | Current user + CSRF token |
| `GET` | `/api/transactions` | Own ledger (`?type=all|deposit|interest|withdraw|adjustment|wallet`) |
| `POST` | `/api/deposits` | Demo or Stripe-pending deposit |
| `POST` | `/api/withdrawals` | Request a payout with bank details |
| `POST` | `/api/wallet/topups` | Wallet top-up (`upi`, `debit`, `credit`) |
| `POST` | `/api/wallet/transfers` | Move wallet funds into a plan |
| `GET` | `/api/admin/overview` | Investors, ledger, pending items, stats |
| `POST` | `/api/admin/users/:id/interest` | Credit one month of interest |
| `POST` | `/api/admin/users/:id/adjustments` | Manual balance adjustment |
| `PATCH` | `/api/admin/users/:id/status` | Suspend / reactivate |
| `POST` | `/api/admin/withdrawals/:id/approve` | Release a payout |
| `POST` | `/api/admin/withdrawals/:id/reject` | Refund a held payout |
| `POST` | `/api/admin/deposits/:id/complete` | Credit a pending deposit |
| `PATCH` | `/api/admin/config` | Update platform settings (cents) |
| `POST` | `/api/admin/accrual` | Run due interest for every investor |
| `POST` | `/api/admin/reset` | Reset the demo database |

Amounts in request bodies are integer cents (`amountCents`, `deltaCents`). Settings are also
cents-based (`starterMinCents`, `minDepositCents`, …).

---

## Security

- **Server-side money and auth.** The browser cannot mint balances; every mutation is
  validated and applied inside a database transaction.
- **Passwords:** `scrypt` with a per-user random salt, constant-time verification.
- **Sessions:** opaque random tokens stored as SHA-256 hashes; `HttpOnly`, `SameSite=Lax`
  cookies (`Secure` in production), sliding expiry, revocation on suspend/logout.
- **CSRF:** double-submit token required on all non-GET routes.
- **Validation:** Zod schemas on every endpoint; text is normalised and length-capped.
- **Rate limiting:** global, auth-specific and write-specific windows.
- **Headers:** Helmet CSP, HSTS, `nosniff`, frame denial, referrer policy.
- **XSS:** React renders data as text; the client never uses `dangerouslySetInnerHTML` and
  ESLint fails the build if it appears. CSV exports escape formula-leading cells.
- **SQL:** prepared statements only; WAL mode with a busy timeout.
- **Errors:** consistent error envelopes; stack traces are suppressed outside development.

---

## Configuration

Copy `.env.example` to `.env` and adjust. Every value is validated at boot by Zod.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test`, `production` |
| `PORT` | `4000` | API / production server port |
| `DATABASE_PATH` | `data/nfb.sqlite` | SQLite file (relative to repo root) |
| `SESSION_TTL_DAYS` | `7` | Session lifetime |
| `TRUST_PROXY` | `false` | Enable behind a reverse proxy |
| `APP_ORIGIN` | `http://localhost:5173` | Expected browser origin |
| `LOG_LEVEL` | `info` | pino level |
| `SEED_DEMO` | `true` outside production | Create the two demo accounts |
| `RESET_DEMO_ENABLED` | `true` outside production | Allow `POST /api/admin/reset` |
| `COINGECKO_API_URL` | CoinGecko simple price | Live USDT→INR source |

Runtime settings (rates, bands, limits, brand, Stripe link) are editable at
**Admin → Settings** and apply immediately.

---

## Tests

```powershell
npm test
npm run lint
npm run build
```

- `test/calc.test.js` — day-wise simple/compound maths, locked monthly payouts, partial terms,
  clamping, CSV output.
- `test/money.test.js` — cents conversion, formatting, plan rates/ranges, CSV injection guards.
- `test/api.test.js` — supertest flow against an in-memory database: session + CSRF, card fees,
  wallet transfers, deposit bands, withdrawal hold/approve/reject, admin interest,
  adjustments, settings, suspension, logout.

Tests run with `NODE_ENV=test` and an isolated in-memory SQLite database, so local data is
never touched.

---

## Deploying

The Express server serves `dist/` when it exists, so the simplest deployment is one process:

```powershell
npm ci
npm run build
npm start
```

Set `NODE_ENV=production`, `APP_ORIGIN` to the public origin, and `TRUST_PROXY=true` behind
nginx/Render/Fly/Cloud Run. In production cookies are `Secure`, so serve over HTTPS.

A multi-stage `Dockerfile` is included:

```powershell
docker build -t new-fintech-brand .
docker run -p 4000:4000 -v nfb-data:/app/data new-fintech-brand
```

GitHub Actions (`.github/workflows/ci.yml`) installs dependencies, lints, tests and builds on
every push and pull request.

**Static-only hosting note:** with `base: "./"` and `HashRouter` the client can still be
published to GitHub Pages, but the project is now full-stack — without the API, auth and money
flows will not work.

---

## Stripe

A client cannot safely take card payments alone. The deposit page can record a **pending**
card deposit and redirect to a configured Stripe Payment Link, but crediting a balance needs a
server-side webhook:

1. Create a Payment Link in Stripe.
2. Set **Admin → Settings → Payment mode = stripe** and paste the link.
3. On `checkout.session.completed`, verify the signature with `STRIPE_WEBHOOK_SECRET` and call
   the existing deposit-completion service for the matching pending deposit.

Never store Stripe secret keys in the browser or in platform settings — only publishable keys
and Payment Links are safe there.

---

## Legal & compliance

Take this seriously before launch:

- **7% per month** is 84% per year simple. **5% per month** is 60% simple, or roughly 79.6%
  compounded. Both are far outside normal regulated investment returns and match the profile
  regulators associate with unlicensed deposit-taking.
- Taking public money and promising returns generally requires a **licence** (securities,
  banking or fund management) plus KYC/AML, disclosures, capital rules and audits.
- “Guaranteed” returns are often illegal to advertise.
- The blueprint’s proposed terms must stay approval-gated until the required regulatory
  approvals, partner agreements and legal disclosures are in place.
- This repository is a **UI/UX and engineering prototype**. It does not implement real KYC,
  AML, custody, audits or regulatory reporting.

Before offering anything real, consult a qualified lawyer and your financial regulator
(e.g. SEBI/RBI in India, SEC/FCA/CMA or the local equivalent).

---

## Known limitations

- SQLite and the in-process rate-limit store assume a single server instance. For horizontal
  scaling use Postgres and a shared limiter/session store.
- Locking is **account-level** in this demo, not one locked principal per deposit.
- Interest is credited on monthly anniversaries for the demo ledger; the calculator shows the
  full actual/365 schedule.
- No email verification, password reset, 2FA, KYC or audit export yet.
- Stripe webhook crediting is documented but not wired up.
- Admin withdrawals are marked completed by an operator; no real bank rails are connected.

---

## Possible next steps

- Postgres + Prisma/Drizzle, Redis sessions and distributed rate limits
- Stripe Checkout + signed, idempotent webhook crediting
- Per-deposit lock buckets and a real settlement ledger
- KYC provider, bank-account verification, 2FA and audit logging
- E2E browser tests (Playwright) and OpenAPI-generated clients
