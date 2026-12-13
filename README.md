# New Fintech Brand — six-plan USDT fintech demo

A complete finance-platform prototype built from the supplied
`NEW FINTECH BRAND.docx` blueprint: marketing site, day-wise interest calculator,
investor dashboard, deposits, withdrawals, a simulated monthly interest ledger, and an
admin console.

The interface is built with **React 18 + Vite**, with the original design system kept in
`assets/css/main.css`. Routing uses `HashRouter`, so the production build works on static
hosts such as GitHub Pages without server rewrites.

> ⚠️ **This is a simulation.** No real money is accepted, no real returns are paid, and every
> balance lives in your browser's `localStorage`. The 5% and 7% monthly rates are proposed
> commercial terms, not live deposit products. See [Legal & compliance](#legal--compliance).
>
> **Currency:** all figures are stored and displayed in **USDT (Tether)**. On load, the app
> fetches the live **USDT → INR** price from CoinGecko (cached for 15 minutes) and the banner
> shows the current rate with a **Refresh** link. If the API is unreachable it falls back to the
> last cached rate, or to the original **₹92.38** reference rate (9 Dec 2026). No on-chain
> transfer takes place. The default ₹100,000 example appears as roughly **1,082.49 USDT**.

---

## The six proposed plans

| Plan | Proposed rate | Deposit band | Lock-in | Withdrawals |
| --- | --- | --- | --- | --- |
| **Flexible** | **5% per month** | Configurable global min–max | None | Can be requested anytime, subject to demo review |
| **Starter 5%** | **5% per month** | **100–500 USDT** | None | Can be requested anytime, subject to demo review |
| **Starter 7%** | **7% per month** | **100–500 USDT** | None | Can be requested anytime, subject to demo review |
| **Growth 5%** | **5% per month** | **500–1,000 USDT** | None | Can be requested anytime, subject to demo review |
| **Growth 7%** | **7% per month** | **500–1,000 USDT** | None | Can be requested anytime, subject to demo review |
| **1-year lock-in** | **7% per month** | Configurable global min–max | **365 days** | Blocked in the demo until the maturity date; monthly simple payout only |

The Starter and Growth bands are capped per deposit; both amount bands are available at either
5% or 7%, and the amount limits and per-plan rates are editable in the admin panel. All six
products stay approval-gated in the copy: a real launch needs the required regulatory approvals,
partner agreements and legal disclosures.

---

## Live USDT → INR rate

Every page resolves the current Tether price on boot:

- **Source:** CoinGecko simple-price API — `ids=tether&vs_currencies=inr`
- **Cache:** `localStorage` key `nfb_usdt_inr_rate_v1`, reused for **15 minutes**
- **Refresh:** the banner's **Refresh** link bypasses the cache and fetches a new rate
- **Fallback:** last cached rate, or the **₹92.38** reference rate if no cache or network exists
- **Timeout:** 2.5 seconds, so a slow or offline API never blocks the page

The resolved rate drives the INR fields on Deposit, Withdraw, Wallet and Calculator, plus the
USDT/INR summary table and the rate shown in the banner and footer.

---

## Quick start

Requires **Node.js 18+** (Node 20 is recommended).

```powershell
npm install
npm run dev
```

Then open **http://localhost:5173**. The Vite dev server supports hot reload, so edits to
`src/` update instantly.

Other commands:

```powershell
npm run build      # production build in dist/
npm run preview    # serve the production build on http://localhost:4173
npm start          # alias for npm run dev
```

On Windows you can also run:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Investor | `investor@newfintechbrand.demo` | `Investor123!` |
| Admin | `admin@newfintechbrand.demo` | `Admin123!` |

The investor account is pre-seeded with a balance and transaction history so the dashboard
looks realistic. **Reset demo data** in the admin console restores everything.

---

## Routes

| Route | Page |
| --- | --- |
| `/` | Landing page + quick estimate |
| `/plans` | Plan comparison, available to guests |
| `/login` | Sign in / sign up |
| `/calculator` | Day-wise interest calculator |
| `/wallet` | Wallet top-ups and card-fee preview (guests can preview fees) |
| `/dashboard` | Investor dashboard (signed in) |
| `/deposit` | Deposit flow + plan selection (signed in) |
| `/withdraw` | Withdrawal request + payout details (signed in) |
| `/transactions` | Filterable activity ledger (signed in) |
| `/admin` | Admin console (admin role only) |

Because the app uses `HashRouter`, links look like `http://localhost:5173/#/dashboard`.
This keeps deep links working when `dist/` is hosted on GitHub Pages or any static file host.

---

## What's included

### Public site (`/`)
- Hero, six-plan comparison, product sections and FAQ
- A quick estimate with a 5% flexible / 7% locked switch
- Strong demo and approval-required disclosures

### Day-wise calculator (`/calculator`)
- Separate plan choices for **5% flexible**, **Starter 5% and Starter 7% (100–500 USDT)**,
  **Growth 5% and Growth 7% (500–1,000 USDT)**, and **7% 1-year locked**
- Amount presets in USDT and INR, start date, duration in days and a duration slider
- **Simple** or **monthly compound** interest on no-lock-in plans;
  **monthly simple payout only** on the locked plan
- Summary cards: maturity value, total interest, effective return, day-1 interest or monthly
  payout, maturity date
- 12-point value chart, locked-vs-flexible comparison, and a scrollable schedule
- Locked plan shows a **monthly payout schedule** (12 payouts of 7% of principal for 365 days)
- Schedule views: all days, first 30, last 30, or monthly summary
- CSV download of the full day-wise or monthly-payout schedule
- Methodology and compliance notes

### Investor area
- **Sign up / sign in** — salted SHA-256 password hashing (demo only)
- **Dashboard** — balance, plan, lock status, total interest, next credit date, projection
- **Plans** — current plan balance, all six cards and a comparison table
- **Wallet** — add money by UPI, debit card or credit card. Credit cards carry a **2% service
  charge deducted from the amount paid**: pay 1,082.49 USDT and 1,060.84 USDT is credited
  (21.65 USDT fee). UPI and debit cards are free. Wallet funds can then be moved into a plan.
  Guests can preview the fee calculation and use the one-click demo-investor button.
- **Deposit** — choose Flexible, Starter 5%/7%, Growth 5%/7% or Locked, pay from your wallet,
  instant demo credit, or Stripe Payment Link redirect (Stripe card deposits also deduct the 2%
  fee). The summary shows USDT and INR in separate columns. Starter and Growth deposits must
  stay inside their USDT bands.
- **Withdraw** — collects account holder name, mobile number, bank name, account number and
  IFSC code for the payout; blocks locked balances until maturity; flexible requests go on hold.
  Bank details are saved with the request for admin review.
- **Activity** — filterable ledger of every movement

### Admin console (`/admin`)
- Platform totals and a global ledger
- Per-investor plan and lock status
- Credit one month of interest, adjust balance, suspend / reactivate
- Approve or reject withdrawal requests (rejection refunds the hold); each request shows the
  investor's bank, account, IFSC and mobile details
- Confirm pending deposits
- Settings: brand, flexible / locked / Starter / Growth rates (both 5% and 7% variants), Starter
  and Growth deposit bands, lock period, min/max limits, payment mode, Stripe link. Display
  currency is fixed to USDT.
- “Run interest now” accrues all due cycles; “Reset demo data” restores the seed

---

## Day-wise calculation methodology

The calculator uses the convention agreed for this build:

- **Day count:** actual days ÷ **365**
- **Daily rate:** `monthlyRatePct ÷ 100 × 12 ÷ 365`
- **Simple interest:** `principal × dailyRate × days`; interest is paid out and does not change
  the earning base
- **Monthly compound:** available on no-lock-in plans. Interest accrues daily, then is
  capitalised at **12 equal monthly rests** per year (`365 ÷ 12 = 30.4167` days). The next day’s
  interest is calculated on the larger balance.
- **Locked plan:** **simple interest only, paid monthly.** Each monthly anniversary pays
  `principal × monthly rate` to the investor. The principal stays fixed, so paid-out interest is
  never added back and cannot compound. For a 365-day term this is **12 payouts**.
- **Effective return:** `totalInterest ÷ principal × 100`

Examples at a 100,000 USDT principal for 365 days:

| Plan | Mode | Monthly payout | Total interest | Maturity value | Effective return |
| --- | --- | --- | --- | --- | --- |
| 5% flexible | Simple | 5,000.00 USDT equivalent | 60,000.00 USDT | 160,000.00 USDT | 60.00% |
| 5% flexible | Monthly compound | — | 79,585.63 USDT | 179,585.63 USDT | 79.59% |
| 7% locked | Simple monthly payout | 7,000.00 USDT | 84,000.00 USDT | 184,000.00 USDT | 84.00% |

> **Currency note:** every amount in the app is displayed in **USDT (Tether)**. The demo was
> seeded in rupees and converted once at **1 USDT = ₹92.38** (9 Dec 2026, CoinGecko). Existing
> browser balances are migrated automatically, so nothing is converted twice. No on-chain
> transfer takes place; this is a local simulation, not a real stablecoin product.

The 7% locked plan does **not** offer monthly compounding. The calculator disables the
compound option while that plan is selected. For 100,000 USDT the schedule shows twelve
7,000.00 USDT payouts, with the closing principal remaining 100,000.00 USDT throughout. A
hypothetical 125.22% return would require reinvesting those payouts, which is not part of
the locked product.

These figures are illustrations, not promises.

**Note on the dashboard simulator:** the public calculator shows a full month-by-month payout
schedule plus the underlying daily accrual. The demo account ledger credits the configured
monthly rate on each monthly account anniversary. On no-lock-in plans that credit is added to
the balance (monthly compounding). On the locked plan it is recorded as a simple payout and does
**not** increase principal. This is a simulation convenience, not a settlement engine.

---

## Project structure

```
.
├── index.html               # Vite HTML entry
├── package.json             # React / Vite dependencies and scripts
├── vite.config.js           # Vite config (relative base, dev port 5173)
├── start.ps1                # Windows helper: install + dev server + open browser
├── assets
│   ├── css/main.css         # full design system (unchanged)
│   └── images/              # retained image assets
└── src
    ├── main.jsx             # React entry point + stylesheet import
    ├── App.jsx              # HashRouter, app shell, route table
    ├── context/
    │   └── AppContext.jsx   # boot, session, config, live rate, auth actions
    ├── components/
    │   ├── Header.jsx       # demo bar, navigation, user menu, rate refresh
    │   ├── Footer.jsx       # footer links and risk disclosure
    │   ├── Icon.jsx         # inline SVG icon renderer
    │   ├── TxRow.jsx        # transaction table row
    │   └── Guards.jsx       # auth/admin route guards + scroll reset
    ├── lib/
    │   ├── core.js          # local DB, auth, plans, interest, wallet, withdrawal
    │   ├── calc.js          # pure actual/365 calculator + CSV export
    │   └── useReveal.js     # scroll-reveal hook for the original animations
    ├── ui/
    │   ├── feedback.js      # toast + confirm-dialog stores
    │   └── FeedbackHost.jsx # toast stack and confirm modal
    └── pages/
        ├── Landing.jsx
        ├── Plans.jsx
        ├── Login.jsx
        ├── Dashboard.jsx
        ├── Wallet.jsx
        ├── Deposit.jsx
        ├── Withdraw.jsx
        ├── Transactions.jsx
        ├── Calculator.jsx
        └── Admin.jsx
```

The calculation engine is a plain ES module, so it can be tested in Node or Vite without the UI:

```js
import { calculate } from "./src/lib/calc.js";

const result = calculate({
  principal: 100000,
  monthlyRatePct: 5, // flexible plan
  days: 365,
  mode: "compound",
  startDate: "2026-01-01"
});
console.log(result.maturityValue); // 179585.63

const locked = calculate({
  principal: 100000,
  monthlyRatePct: 7, // locked plan
  days: 365,
  mode: "simple",
  payout: "monthly",
  startDate: "2026-01-01"
});
console.log(locked.payouts.map((p) => p.interest)); // 12 × 7000
console.log(locked.totalInterest); // 84000
```

Data model (in `localStorage`, key `nfb_db_v1`):

```js
{
  config: {
    brand, monthlyRatePct, lockedRatePct, lockPeriodDays,
    starterRatePct, starter7RatePct, growth5RatePct, growthRatePct,
    starterMinUsdt, starterMaxUsdt, growthMinUsdt, growthMaxUsdt,
    minDeposit, minWithdraw, maxDeposit, cardFeePct, minWalletTopUp,
    currency, locale, paymentMode, stripeLink, supportEmail
  },
  users: [{
    id, name, email, phone, role, status, plan, lockUntil,
    balance, walletBalance, totalWalletAdded, totalCardFees,
    totalDeposited, totalInterest, lastInterestAt, createdAt,
    salt, passwordHash
  }],
  transactions: [{ id, userId, type, amount, status, note, plan, payout, createdAt }]
}
```

Existing `nfb_db_v1` and `nfb_session_v1` data from the earlier static build is reused and
migrated automatically.

---

## Changing rates and lock terms

Sign in as admin → **Admin console → Settings**, then save:

- **Flexible monthly rate** — default `5`
- **Locked monthly rate** — default `7`
- **Starter 5% / Starter 7% monthly rates** — default `5` / `7`
- **Growth 5% / Growth 7% monthly rates** — default `5` / `7`
- **Starter / Growth deposit bands** — default `100–500` and `500–1,000` USDT
- **Lock-in period (days)** — default `365`
- Minimum / maximum deposit and withdrawal limits
- Brand name, Stripe link and support email

The public calculator, landing estimate, deposit page, dashboard and lock messaging all read
from that one configuration. To change the defaults for a fresh install, edit `DEFAULT_CONFIG`
in `src/lib/core.js`.

Demo lock behaviour:
- Choosing the locked plan on deposit sets the account to the locked plan and records a maturity
  date.
- The locked balance cannot be withdrawn in the demo until that date.
- Locked-plan interest is a simple payout: it increases total interest earned but not principal.
- A pending deposit does not lock or credit the account until it is confirmed.
- Once the lock expires, the account returns to the flexible plan on the next page load.

---

## Real payments with Stripe

A static client **cannot safely take card payments on its own**: you need a server to create
checkout sessions and to receive webhooks with a secret key. The clean static-friendly path:

1. In Stripe, create a **Payment Link** (one per amount tier, or a customer-chosen amount).
2. Paste the link into **Admin → Settings → Stripe Payment Link URL** and set **Payment mode**
   to `stripe`.
3. Investors are redirected to Stripe checkout and a **pending** deposit is recorded.
4. Add a tiny server endpoint that listens for `checkout.session.completed`, verifies the
   signature, and credits the matching deposit.

Minimal server sketch (Node + Express) — **keep this server-side**:

```js
import express from "express";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const app = express();

app.post("/webhook", express.raw({ type: "application/json" }), (req, res) => {
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    // 1. Look up your pending deposit by session.client_reference_id or metadata
    // 2. Mark it completed and credit the user's balance in your real database
    // 3. Never trust amounts sent from the browser
  }
  res.json({ received: true });
});

app.listen(4242);
```

You will also need a real database and server-side sessions. The browser-only
`localStorage` auth in this demo is **not** suitable for production — anyone can edit it.

---

## Deploying to GitHub Pages

```powershell
npm run build
```

Publish the contents of `dist/` to your Pages branch (for example with `gh-pages`, or a GitHub
Actions workflow). The Vite config uses `base: "./"` and the app uses `HashRouter`, so assets and
deep links resolve correctly under a repository subpath such as
`https://username.github.io/repo-name/`.

If you prefer clean URLs without the `#`, switch `HashRouter` to `BrowserRouter` in
`src/App.jsx` and configure a Pages SPA fallback (a `404.html` that serves `index.html`).

---

## Legal & compliance

Take this seriously before launch:

- **7% per month** is 84% per year simple. The locked plan does **not** reinvest interest;
  a hypothetical 125.2% would require monthly compounding, which is not offered on that plan.
  **5% per month** is 60% simple, or about 79.6% compounded on the flexible plan. Both are far
  outside normal regulated investment returns and are the exact profile regulators associate
  with unlicensed deposit-taking and Ponzi schemes.
- Taking money from the public and promising returns generally requires a **licence**
  (securities, banking, or fund management) and ongoing compliance: KYC/AML, disclosures,
  capital rules and audits.
- “Guaranteed” returns are often illegal to advertise. Markets can lose money.
- The supplied blueprint’s proposed terms must stay disabled/approval-gated until the required
  regulatory approvals, partner agreements and legal disclosures are in place.
- This repository is a **UI/UX prototype**. It does not implement real KYC, AML, custody,
  audits or regulatory reporting.

Before offering anything real, consult a qualified lawyer and your financial regulator
(e.g. SEBI/RBI in India, SEC/FCA/CMA or your local equivalent).

---

## Limitations of this build

- Data is per-browser and can be cleared at any time
- Client-side auth is not secure (demo only)
- No real payment processing or webhook listener
- No email, KYC, 2FA, or audit logging beyond the local ledger
- The dashboard interest ledger uses a simplified monthly-anniversary credit; the dedicated
  calculator provides the full actual/365 schedule plus the locked plan's monthly payout
  schedule. Locked-plan credits are simple payouts and do not increase principal
- Locking is account-level in this demo, not a separate locked principal per deposit

---

## Ideas for next steps

- Move the `src/lib/core.js` logic to a real backend (Node/Express, FastAPI, Django) with Postgres
- Add server-side sessions + password reset + email verification
- Add Stripe Checkout + webhook crediting with idempotency keys
- Add KYC provider (e.g. Persona/Onfido) and withdrawal bank details validation
- Model locked principal per deposit instead of one account-level plan
- Add an audit trail, admin roles, and rate-limiting
- Add automated tests for day-count edges, leap years and rest boundaries
