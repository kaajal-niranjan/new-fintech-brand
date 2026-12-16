# New Fintech Brand — frontend

The React client for the six-plan USDT fintech demo: marketing site, day-wise interest
calculator, investor dashboard, wallets, deposits, withdrawals, activity ledger and admin
console.

**Stack:** React 18 · Vite 5 · React Router 6 (HashRouter) · TanStack Query · React Hook Form + Zod

> ⚠️ **This is a simulation.** No real money is accepted, no real returns are paid, and no
> on-chain transfer takes place. The 5% and 7% monthly rates are proposed commercial terms,
> not live deposit products.

---

## The API lives in its own repo

This repo is **client-only**. The backend is `new-fintech_backend` (Express + SQLite) and it
must be running before the app is usable. Start it first:

```powershell
cd ..\new-fintech_backend
npm run dev          # API on http://localhost:4000
```

## Quick start

```powershell
npm install
npm run dev          # Web on http://localhost:5173
```

Vite proxies `/api` to `http://localhost:4000`, so there is nothing else to configure. Every
request goes out as a relative `/api/...` path and the browser sees one origin — cookies and
CSRF work exactly as if the two halves were deployed as one service.

If your backend listens somewhere else, create `.env`:

```dotenv
VITE_API_PROXY_TARGET=http://localhost:4100
```

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Investor | `investor@newfintechbrand.demo` | `Investor123!` |
| Admin | `admin@newfintechbrand.demo` | `Admin123!` |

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

`HashRouter` is used, so links look like `http://localhost:5173/#/dashboard` and deep links
work on any static host.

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

## Project layout

```
client/
  index.html              SPA entry, fonts, meta
  public/assets/images/   static images
  src/
    app/App.jsx           QueryClient, HashRouter, route table, guards
    api/client.js         fetch wrapper: cookies + CSRF header
    context/              session/config/rate provider + useApp hook
    components/           Header, Footer, Guards, TxRow, Icon, ErrorBoundary
      ui/                 Button, Card, Field, Badge, Modal, Spinner, EmptyState, PageHead
      feedback/           toast stack + confirm dialog hosts
    features/
      landing/ plans/ auth/ dashboard/ wallet/
      deposits/ withdrawals/ transactions/ calculator/ admin/
    lib/                  format, plan + calculator helpers, tx metadata
    styles/main.css       design system
shared/                   plan rates, money-in-cents rules, actual/365 calculator
test/                     Vitest suites for the shared money + calculator helpers
nginx/                    production container config (serves dist/ + proxies /api)
```

`shared/` holds the plan rates and money rules. The backend keeps its own identical copy,
so the two repos stay independent — if you change a rate or band here, change it in
`new-fintech_backend/shared/` too.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 (proxies `/api` → backend) |
| `npm run build` | Production bundle into `dist/` |
| `npm run preview` | Preview the build (port 5000, proxies `/api` → backend) |
| `npm test` | Vitest suites |
| `npm run test:watch` | Watch mode |
| `npm run lint` | ESLint (React, hooks, no `dangerouslySetInnerHTML`) |

---

## Environment

| Variable | Default | Used by | Purpose |
| --- | --- | --- | --- |
| `VITE_API_PROXY_TARGET` | `http://localhost:4000` | dev + preview server | Where `/api` is forwarded |
| `BACKEND_URL` | `http://localhost:4000` | Docker runtime | Where nginx forwards `/api` |

---

## Security

- **The browser never decides how much money exists.** Every balance, ledger entry and limit
  comes from the API; the client only renders responses and requests changes.
- **CSRF:** state-changing requests send the `X-CSRF-Token` header supplied by
  `GET /api/auth/session`.
- **XSS:** React renders data as text; `dangerouslySetInnerHTML` is banned by ESLint.
- **CSV exports** escape formula-leading cells.

---

## Deploying

```powershell
npm ci
npm run build          # → dist/
```

Serve `dist/` from any static host, as long as `/api` reaches the backend. The included
`Dockerfile` builds the bundle and serves it with nginx, proxying `/api` to `BACKEND_URL`:

```powershell
docker build -t new-fintech-brand-web .
docker run -p 8080:80 -e BACKEND_URL=http://api.example.com new-fintech-brand-web
```

`npm run preview` serves the same build locally with the dev proxy.

---

## Tests

```powershell
npm test
npm run lint
```

- `test/calc.test.js` — day-wise simple/compound maths, locked monthly payouts, partial terms,
  clamping, CSV output.
- `test/money.test.js` — cents conversion, formatting, plan rates/ranges, CSV injection guards.

API and database tests live in `new-fintech_backend`.

---

## Legal & compliance

Take this seriously before launch:

- **7% per month** is 84% per year simple. **5% per month** is 60% simple, or roughly 79.6%
  compounded. Both are far outside normal regulated investment returns and match the profile
  regulators associate with unlicensed deposit-taking.
- Taking public money and promising returns generally requires a **licence** (securities,
  banking or fund management) plus KYC/AML, disclosures, capital rules and audits.
- “Guaranteed” returns are often illegal to advertise.
- The blueprint's proposed terms must stay approval-gated until the required regulatory
  approvals, partner agreements and legal disclosures are in place.
- This repository is a **UI/UX and engineering prototype**. It does not implement real KYC,
  AML, custody, audits or regulatory reporting.

Before offering anything real, consult a qualified lawyer and your financial regulator
(e.g. SEBI/RBI in India, SEC/FCA/CMA or the local equivalent).

---

## Currency

- **Storage:** all amounts are integer **USDT cents** on the API and displayed in **USDT**.
- **INR:** the app fetches the live **USDT → INR** price from the backend (cached 15 minutes)
  and falls back to the **₹92.38** reference rate. The default ₹100,000 example appears as
  roughly **1,082.49 USDT**.

