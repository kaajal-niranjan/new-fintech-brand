import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { money, pct, planDays, planLabel, planRange, planRangeText, planRate } from "../lib/core.js";
import useReveal from "../lib/useReveal.js";

const FAQS = [
  {
    q: "Is this a real investment product?",
    a: "No. New Fintech Brand is a software demo. No real money is accepted, no real returns are paid, and all balances live only in your browser's local storage. The 5% and 7% monthly rates are proposed terms pending regulatory approval and are not live products."
  },
  {
    q: "How is day-wise interest calculated?",
    a: "Daily interest uses actual days over 365: amount × monthly rate × 12 ÷ 365. Simple mode pays that interest out. Compound mode adds it to the balance at each monthly rest (365 ÷ 12 = 30.4167 days), so the next day's interest is calculated on the larger balance. Compound is available on the flexible plan; the locked plan pays 7% of principal every month as simple interest and never compounds. The full calculator shows every day and lets you download the schedule as CSV."
  },
  {
    q: "What does the 1-year lock-in mean?",
    a: "The 7% monthly plan is proposed for a minimum 365-day term. In this demo, the locked balance cannot be withdrawn before the maturity date shown by the calculator. Locked-plan interest is simple and paid out, not compounded. The 5% flexible plan has no such lock. Both are illustrations, not offers."
  },
  {
    q: "How do withdrawals work?",
    a: "On the flexible plan, a withdrawal request is placed on hold and then reviewed by an administrator. On the locked plan, early withdrawal is blocked until maturity. Approved payouts are marked completed; rejected requests return the funds to the demo balance."
  },
  {
    q: "How does the wallet and 2% card fee work?",
    a: "Add money by UPI, debit card or credit card. Credit cards carry a 2% service charge deducted from the amount you pay: pay 1,082.49 USDT and 1,060.84 USDT is added to your wallet (21.65 USDT fee). UPI and debit cards are free. Wallet funds can then be moved into any plan with no additional charge. Starter and Growth deposits must stay inside their 100–500 and 500–1,000 USDT bands, and each band is available at 5% or 7%. All of this is simulated."
  },
  {
    q: "Can I take real payments?",
    a: "This React build can redirect to a Stripe Payment Link, but crediting a balance after a real payment requires a server-side webhook. The README explains the small backend you would add. Never put secret keys in client-side code."
  },
  {
    q: "What's the catch with 5% or 7% per month?",
    a: "7% per month is 84% per year simple. The locked plan does not reinvest interest; a hypothetical 125.2% would require monthly compounding, which is not offered on that plan. 5% per month is 60% simple, or about 79.6% if compounded on the flexible plan. These are far above normal regulated investment returns and are a classic red flag. Public deposit-taking and promised returns usually require a licence and may be illegal otherwise. Treat this project strictly as a demo until qualified lawyers and the relevant regulator review the model."
  }
];

const AMOUNTS = ["108.25", "541.24", "1082.49", "5412.43"];

export default function Landing() {
  const { user, config } = useApp();
  useReveal();

  const flexRate = planRate("flex", { config });
  const lockedRate = planRate("locked", { config });
  const starterRate = planRate("starter", { config });
  const starter7Rate = planRate("starter7", { config });
  const growth5Rate = planRate("growth5", { config });
  const growthRate = planRate("growth", { config });
  const lockDays = planDays({ config });
  const lockName = planLabel("locked", { config });
  const lockShort = lockDays === 365 ? "1-year lock" : `${lockDays}-day lock`;
  const starterMin = Number(planRange("starter", { config }).min || 0).toLocaleString("en-US", {
    maximumFractionDigits: 2
  });

  const [amount, setAmount] = useState("1,082.49");
  const [activeAmount, setActiveAmount] = useState("1082.49");
  const [months, setMonths] = useState(12);
  const [openFaq, setOpenFaq] = useState(0);

  const principal = Math.max(0, Number(String(amount).replace(/[^0-9.]/g, "")) || 0);
  const n = Math.max(12, Number(months) || 12);
  const rate = lockedRate / 100;
  const future = principal * (1 + rate * n);
  const interest = future - principal;
  const monthly = principal * rate;
  const future12 = principal * (1 + rate * 12);

  function chooseAmount(value) {
    setActiveAmount(value);
    setAmount(value);
  }

  function changeMonths(value) {
    setMonths(Math.max(12, Number(value) || 12));
  }

  return (
    <main>
      {/* HERO */}
      <section className="hero">
        <div className="hero-grid"></div>
        <div className="orb a"></div>
        <div className="orb b"></div>
        <div className="container hero-inner">
          <div>
            <span className="eyebrow">● 5% flexible · 7% locked · capped plans</span>
            <h1>
              Six proposed plans. <span className="accent">One day-wise</span>{" "}
              <span className="accent-gold">view.</span>
            </h1>
            <p className="lede">
              Compare <strong>{pct(config.monthlyRatePct)}</strong> per month with no lock-in against{" "}
              <strong>{pct(config.lockedRatePct)}</strong> per month with a <span>{lockName.toLowerCase()}</span>.
              The calculator shows every day of interest, simple or compounded — and the exact maturity date.
            </p>
            <div className="hero-cta">
              {user ? (
                <Link to="/dashboard" className="btn btn-primary btn-lg">
                  Open my dashboard
                </Link>
              ) : (
                <Link to="/login?mode=signup" className="btn btn-primary btn-lg">
                  Create free account
                </Link>
              )}
              <Link to="/calculator" className="btn btn-ghost btn-lg">
                Try the day-wise calculator
              </Link>
              <Link to="/wallet" className="btn btn-ghost btn-lg">
                Open wallet
              </Link>
            </div>
            <div className="hero-stats">
              <div className="stat">
                <b>{pct(config.monthlyRatePct)}</b>
                <span>Flexible monthly</span>
              </div>
              <div className="stat">
                <b>{pct(config.lockedRatePct)}</b>
                <span>Locked monthly</span>
              </div>
              <div className="stat">
                <b>{lockDays} days</b>
                <span>Lock-in period</span>
              </div>
              <div className="stat">
                <b>Actual/365</b>
                <span>Day-wise basis</span>
              </div>
            </div>
          </div>

          {/* CALCULATOR */}
          <div className="card calc-card reveal" id="calculator">
            <div className="field">
              <div className="input-wrap">
                <span className="prefix unit">USDT</span>
                <input
                  id="calcAmount"
                  className="input calc-amount with-unit"
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  aria-label="Initial amount in USDT"
                  onChange={(event) => setAmount(event.target.value)}
                />
              </div>
              <div className="amount-pills">
                {AMOUNTS.map((value) => (
                  <button
                    key={value}
                    className={`pill${activeAmount === value ? " active" : ""}`}
                    type="button"
                    onClick={() => chooseAmount(value)}
                  >
                    {Number(value).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    })}
                  </button>
                ))}
              </div>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <div className="range-row">
                <label htmlFor="calcMonths">Time horizon</label>
                <output id="calcMonthsOut">{n} months</output>
              </div>
              <input
                id="calcMonths"
                className="range"
                type="range"
                min="1"
                max="60"
                step="1"
                value={n}
                aria-label="Months"
                style={{ "--pct": `${((n - 1) / 59) * 100}%` }}
                onChange={(event) => changeMonths(event.target.value)}
              />
              <div className="range-row small muted">
                <span>1 month</span>
                <span>5 years</span>
              </div>
            </div>
            <div className="calc-out">
              <div className="small muted">Projected balance</div>
              <div className="big">{money(future)}</div>
              <div className="calc-breakdown">
                <div>
                  Interest earned<b>{money(interest)}</b>
                </div>
                <div>
                  <span>Interest in month 1</span>
                  <b>{money(monthly)}</b>
                </div>
              </div>
            </div>
            <p className="help" style={{ marginTop: 14 }}>
              Simple interest at <span>{pct(lockedRate)}</span>. In 12 months the same amount becomes{" "}
              <strong>{money(future12)}</strong>. Figures are illustrative, not a promise.{" "}
              <Link className="link" to="/calculator">
                Open the full day-wise calculator →
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* STRIP */}
      <div className="strip" aria-hidden="true">
        <div className="strip-inner">
          <span>◆ <b>{pct(config.monthlyRatePct)}</b> flexible plan</span>
          <span>◆ <b>{pct(config.lockedRatePct)}</b> {lockShort}</span>
          <span>◆ Day-wise schedule</span>
          <span>◆ Simple vs compound</span>
          <span>◆ Transparent ledger</span>
          <span>◆ Approval-gated demo</span>
          <span>◆ <b>{pct(config.monthlyRatePct)}</b> flexible plan</span>
          <span>◆ <b>{pct(config.lockedRatePct)}</b> {lockShort}</span>
          <span>◆ Day-wise schedule</span>
          <span>◆ Simple vs compound</span>
          <span>◆ Transparent ledger</span>
          <span>◆ Approval-gated demo</span>
        </div>
      </div>

      {/* PLANS */}
      <section className="section plans-showcase" id="plans">
        <div className="container">
          <div className="plan-cards">
            <article className="plan-card reveal">
              <div className="plan-card-head blue">
                <span className="plan-card-ico">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/><path d="M8 15h2M14 15h2"/></svg>
                </span>
                <div>
                  <h3>Monthly earnings plan</h3>
                  <p>Get {pct(config.monthlyRatePct)} monthly returns</p>
                </div>
              </div>
              <div className="plan-card-body">
                <ul>
                  <li>Flexible investment</li>
                  <li>Instant tracking</li>
                  <li>Withdraw anytime</li>
                </ul>
                <div className="plan-rate-block">
                  <b>{pct(config.monthlyRatePct)}</b>
                  <span>Monthly</span>
                </div>
              </div>
              <div className="plan-card-foot">
                <Link className="btn btn-primary btn-block" to="/deposit?plan=flex">
                  Invest now <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>

            <article className="plan-card reveal">
              <div className="plan-card-head indigo">
                <span className="plan-card-ico">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 7 4 4 5-6 5 6 4-4-2 11H5L3 7Z"/><path d="M5 21h14"/></svg>
                </span>
                <div>
                  <h3>{lockName} plan</h3>
                  <p>Get {pct(config.lockedRatePct)} monthly for 1 year</p>
                </div>
                <span className="plan-pop">★ Popular</span>
              </div>
              <div className="plan-card-body">
                <ul>
                  <li>Higher monthly return</li>
                  <li>Secure &amp; stable</li>
                  <li>Long-term growth</li>
                </ul>
                <div className="plan-rate-block locked">
                  <b>{pct(config.lockedRatePct)}</b>
                  <span>Monthly</span>
                </div>
              </div>
              <div className="plan-card-foot">
                <Link className="btn btn-indigo btn-block" to="/deposit?plan=locked">
                  Choose plan <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>

            <article className="plan-card reveal">
              <div className="plan-card-head sky">
                <span className="plan-card-ico">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>
                </span>
                <div>
                  <h3>Starter 5% plan</h3>
                  <p>{planRangeText("starter", { config })} · {pct(starterRate)} monthly</p>
                </div>
              </div>
              <div className="plan-card-body">
                <ul>
                  <li>Deposit {planRangeText("starter", { config })}</li>
                  <li>{pct(starterRate)} monthly return</li>
                  <li>No lock-in</li>
                </ul>
                <div className="plan-rate-block">
                  <b>{pct(starterRate)}</b>
                  <span>Monthly</span>
                </div>
              </div>
              <div className="plan-card-foot">
                <Link className="btn btn-primary btn-block" to="/deposit?plan=starter">
                  Start with {starterMin} USDT <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>

            <article className="plan-card reveal">
              <div className="plan-card-head blue">
                <span className="plan-card-ico">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>
                </span>
                <div>
                  <h3>Starter 7% plan</h3>
                  <p>{planRangeText("starter7", { config })} · {pct(starter7Rate)} monthly</p>
                </div>
                <span className="plan-pop">★ 7%</span>
              </div>
              <div className="plan-card-body">
                <ul>
                  <li>Deposit {planRangeText("starter7", { config })}</li>
                  <li>{pct(starter7Rate)} monthly return</li>
                  <li>No lock-in</li>
                </ul>
                <div className="plan-rate-block locked">
                  <b>{pct(starter7Rate)}</b>
                  <span>Monthly</span>
                </div>
              </div>
              <div className="plan-card-foot">
                <Link className="btn btn-indigo btn-block" to="/deposit?plan=starter7">
                  Choose Starter 7% <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>

            <article className="plan-card reveal">
              <div className="plan-card-head navy">
                <span className="plan-card-ico">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>
                </span>
                <div>
                  <h3>Growth 5% plan</h3>
                  <p>{planRangeText("growth5", { config })} · {pct(growth5Rate)} monthly</p>
                </div>
              </div>
              <div className="plan-card-body">
                <ul>
                  <li>Deposit {planRangeText("growth5", { config })}</li>
                  <li>{pct(growth5Rate)} monthly return</li>
                  <li>No lock-in</li>
                </ul>
                <div className="plan-rate-block">
                  <b>{pct(growth5Rate)}</b>
                  <span>Monthly</span>
                </div>
              </div>
              <div className="plan-card-foot">
                <Link className="btn btn-primary btn-block" to="/deposit?plan=growth5">
                  Choose Growth 5% <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>

            <article className="plan-card reveal">
              <div className="plan-card-head indigo">
                <span className="plan-card-ico">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>
                </span>
                <div>
                  <h3>Growth 7% plan</h3>
                  <p>{planRangeText("growth", { config })} · {pct(growthRate)} monthly</p>
                </div>
                <span className="plan-pop">★ Popular</span>
              </div>
              <div className="plan-card-body">
                <ul>
                  <li>Deposit {planRangeText("growth", { config })}</li>
                  <li>{pct(growthRate)} monthly return</li>
                  <li>No lock-in</li>
                </ul>
                <div className="plan-rate-block locked">
                  <b>{pct(growthRate)}</b>
                  <span>Monthly</span>
                </div>
              </div>
              <div className="plan-card-foot">
                <Link className="btn btn-indigo btn-block" to="/deposit?plan=growth">
                  Choose Growth 7% <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>
          </div>
          <p className="plans-note">
            Proposed commercial terms · Approval required before activation · Figures are illustrative, not a
            promise.
          </p>
        </div>
      </section>

      {/* HOW */}
      <section className="section" id="how" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2>Three steps from demo deposit to day-wise clarity</h2>
            <p>
              Choose a proposed plan, see the calculator's day-by-day projection, and know exactly when the balance
              is available.
            </p>
          </div>
          <div className="grid grid-3 steps">
            <div className="feature step reveal">
              <h3>Choose a rate and deposit band</h3>
              <p>
                Pick 5% flexible, 7% locked, or a capped Starter / Growth band at either 5% or 7%. All are
                simulations.
              </p>
            </div>
            <div className="feature step reveal">
              <h3>See interest day by day</h3>
              <p>
                The calculator applies actual days over 365: simple pays interest out, while compound reinvests at
                each monthly rest. Compound is available on no-lock-in plans; the locked plan pays a monthly simple
                payout and never compounds.
              </p>
            </div>
            <div className="feature step reveal">
              <h3>Withdraw by plan terms</h3>
              <p>
                The flexible balance can be requested anytime. The locked balance stays unavailable until its
                maturity date in this demo.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Platform</span>
            <h2>Everything you need to run the product</h2>
            <p>Investor-facing pages plus a full admin console — built with React, CSS and JavaScript.</p>
          </div>
          <div className="grid grid-3">
            <div className="feature reveal">
              <div className="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg></div>
              <h3>Day-wise calculation engine</h3>
              <p>
                Every day of interest is shown with opening value, daily accrual, cumulative interest and closing
                value. Compound rests are capitalised monthly.
              </p>
            </div>
            <div className="feature reveal">
              <div className="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="M7 15h4"/></svg></div>
              <h3>Wallet + plan-aware deposits</h3>
              <p>
                Add money to your wallet by UPI, debit card or credit card — credit cards carry a 2% service charge,
                so 1,082.49 USDT paid adds 1,060.84 USDT. Then move wallet funds into any plan.
              </p>
            </div>
            <div className="feature reveal">
              <div className="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg></div>
              <h3>Admin oversight</h3>
              <p>
                See every investor, credit interest manually, adjust balances, approve payouts and tune the platform
                rate.
              </p>
            </div>
            <div className="feature reveal">
              <div className="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>
              <h3>Live payout schedule</h3>
              <p>Each account shows the next credit date, days remaining and a projected six-month balance chart.</p>
            </div>
            <div className="feature reveal">
              <div className="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13h.01"/></svg></div>
              <h3>Full transaction ledger</h3>
              <p>Every deposit, withdrawal, interest credit and adjustment is recorded with a timestamp and status.</p>
            </div>
            <div className="feature reveal">
              <div className="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>
              <h3>Local-first privacy</h3>
              <p>
                This build stores data in your browser only. Nothing is uploaded anywhere — ideal for demos and
                learning.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section" id="faq">
        <div className="container" style={{ maxWidth: 840 }}>
          <div className="section-head center">
            <span className="eyebrow">FAQ</span>
            <h2>Questions, answered</h2>
          </div>
          <div>
            {FAQS.map((item, index) => {
              const open = openFaq === index;
              return (
                <div key={item.q} className={`faq-item${open ? " open" : ""}`}>
                  <button
                    className="faq-q"
                    type="button"
                    onClick={() => setOpenFaq(open ? -1 : index)}
                  >
                    {item.q}
                    <span className="plus">+</span>
                  </button>
                  <div className="faq-a" style={{ maxHeight: open ? 520 : 0 }}>
                    <p>{item.a}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="cta-band reveal">
            <span className="eyebrow">Get started</span>
            <h2>Run the numbers before you run the demo</h2>
            <p>
              Open the calculator, compare 5% flexible against 7% locked, and download the full schedule. The
              flexible plan is shown day-wise; the locked plan uses a monthly simple payout schedule.
            </p>
            <div className="hero-cta" style={{ justifyContent: "center", marginBottom: 0 }}>
              <Link to="/calculator" className="btn btn-primary btn-lg">
                Open calculator
              </Link>
              {user ? (
                <Link to="/dashboard" className="btn btn-ghost btn-lg">
                  Open my dashboard
                </Link>
              ) : (
                <Link to="/login?mode=signup" className="btn btn-ghost btn-lg">
                  Create demo account
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
