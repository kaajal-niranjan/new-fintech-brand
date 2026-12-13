import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { money, pct, planDays, planLabel, planRange, planRangeText, planRate, shortDate } from "../lib/core.js";
import useReveal from "../lib/useReveal.js";

export default function Plans() {
  const { user, config } = useApp();
  useReveal();

  const flexRate = planRate("flex", { config });
  const lockedRate = planRate("locked", { config });
  const starterRate = planRate("starter", { config });
  const starter7Rate = planRate("starter7", { config });
  const growth5Rate = planRate("growth5", { config });
  const growthRate = planRate("growth", { config });
  const lockDays = planDays({ config });
  const lockName = lockDays === 365 ? "1-year lock-in" : `${lockDays}-day lock-in`;
  const starterMin = Number(planRange("starter", { config }).min || 0).toLocaleString("en-US", {
    maximumFractionDigits: 2
  });

  const locked = !!(user && user.plan === "locked" && user.lockUntil && new Date(user.lockUntil) > new Date());
  const currentRate = user ? planRate(user.plan, { config }) : 0;
  const currentName = user
    ? locked
      ? `${lockName} · ${pct(currentRate)} p.m. · locked until ${shortDate(user.lockUntil)}`
      : `${planLabel(user.plan, { config })} · ${pct(currentRate)} p.m.`
    : "";

  return (
    <main className="app">
      <div className="container">
        <div className="page-head">
          <div>
            <h1>Plans</h1>
            <p>Compare the six proposed plans and choose the deposit band and rate that fit your amount.</p>
          </div>
          <div className="page-actions">
            <Link to="/calculator" className="btn btn-ghost">
              Open calculator
            </Link>
            <Link to="/wallet" className="btn btn-primary">
              Add money to wallet
            </Link>
          </div>
        </div>

        {user ? (
          <div className="balance-card" id="plansCurrentCard">
            <div className="deco"></div>
            <div className="label-row">
              <span>Plan balance</span>
              <span className={`badge ${locked ? "pending" : "completed"}`} id="plansCurrentBadge">
                {locked ? "Locked" : "Active"}
              </span>
            </div>
            <div className="amount" id="plansBalance">{money(user.balance)}</div>
            <div className="delta" id="plansCurrentName">{currentName}</div>
            <div className="actions">
              <Link to="/deposit" className="btn btn-primary btn-sm">
                Add to plan
              </Link>
              <Link to="/withdraw" className="btn btn-ghost btn-sm">
                Withdraw
              </Link>
              <Link to="/dashboard" className="btn btn-ghost btn-sm">
                Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="notice info" id="plansGuestNote">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01"/><path d="M11 12h1v4h1"/></svg>
            <div>
              <b>Sign in to invest.</b> You can compare plans here.{" "}
              <Link className="link" to="/login?next=/plans">
                Sign in
              </Link>{" "}
              or{" "}
              <Link className="link" to="/login?mode=signup&next=/plans">
                create an account
              </Link>{" "}
              to add funds to a plan.
            </div>
          </div>
        )}

        <div className="plan-cards">
          <article className="plan-card reveal">
            <div className="plan-card-head blue">
              <span className="plan-card-ico">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/><path d="M8 15h2M14 15h2"/></svg>
              </span>
              <div>
                <h3>Flexible plan</h3>
                <p>{pct(flexRate)} monthly · no lock-in</p>
              </div>
            </div>
            <div className="plan-card-body">
              <ul>
                <li>Deposit {planRangeText("flex", { config })}</li>
                <li>Withdraw anytime</li>
                <li>Simple or monthly compound</li>
              </ul>
              <div className="plan-rate-block">
                <b>{pct(flexRate)}</b>
                <span>Monthly</span>
              </div>
            </div>
            <div className="plan-card-foot">
              <Link className="btn btn-primary btn-block" to="/deposit?plan=flex">
                Choose Flexible <span aria-hidden="true">→</span>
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
                <p>{pct(lockedRate)} monthly · simple payout</p>
              </div>
              <span className="plan-pop">★ Popular</span>
            </div>
            <div className="plan-card-body">
              <ul>
                <li>Deposit {planRangeText("locked", { config })}</li>
                <li>Lock-in {lockDays} days</li>
                <li>Monthly simple payout only</li>
              </ul>
              <div className="plan-rate-block locked">
                <b>{pct(lockedRate)}</b>
                <span>Monthly</span>
              </div>
            </div>
            <div className="plan-card-foot">
              <Link className="btn btn-indigo btn-block" to="/deposit?plan=locked">
                Choose locked <span aria-hidden="true">→</span>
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
                <li>No lock-in</li>
                <li>Simple or monthly compound</li>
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
                <li>No lock-in</li>
                <li>Simple or monthly compound</li>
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
                <li>No lock-in</li>
                <li>Simple or monthly compound</li>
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
                <li>No lock-in</li>
                <li>Simple or monthly compound</li>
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
          Proposed commercial terms · approval required before activation · figures are illustrative, not a promise.
        </p>

        <div className="card flat" style={{ padding: 0, overflow: "hidden", marginTop: 28 }}>
          <div className="card-title" style={{ padding: "20px 22px 0", marginBottom: 14 }}>
            <div>
              <h3>Plan comparison</h3>
              <div className="sub">Rates, deposit bands and lock-in at a glance</div>
            </div>
          </div>
          <div className="table-wrap" style={{ border: 0, borderRadius: 0, borderTop: "1px solid var(--line)" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th className="right">Monthly rate</th>
                  <th>Deposit band</th>
                  <th>Lock-in</th>
                  <th>Interest treatment</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>Flexible</b></td>
                  <td className="right mono">{pct(flexRate)}</td>
                  <td>{planRangeText("flex", { config })}</td>
                  <td>None</td>
                  <td>Simple or monthly compound</td>
                </tr>
                <tr>
                  <td><b>Starter 5%</b></td>
                  <td className="right mono">{pct(starterRate)}</td>
                  <td>{planRangeText("starter", { config })}</td>
                  <td>None</td>
                  <td>Simple or monthly compound</td>
                </tr>
                <tr>
                  <td><b>Starter 7%</b></td>
                  <td className="right mono">{pct(starter7Rate)}</td>
                  <td>{planRangeText("starter7", { config })}</td>
                  <td>None</td>
                  <td>Simple or monthly compound</td>
                </tr>
                <tr>
                  <td><b>Growth 5%</b></td>
                  <td className="right mono">{pct(growth5Rate)}</td>
                  <td>{planRangeText("growth5", { config })}</td>
                  <td>None</td>
                  <td>Simple or monthly compound</td>
                </tr>
                <tr>
                  <td><b>Growth 7%</b></td>
                  <td className="right mono">{pct(growthRate)}</td>
                  <td>{planRangeText("growth", { config })}</td>
                  <td>None</td>
                  <td>Simple or monthly compound</td>
                </tr>
                <tr>
                  <td><b>Locked</b></td>
                  <td className="right mono">{pct(lockedRate)}</td>
                  <td>{planRangeText("locked", { config })}</td>
                  <td>{lockDays} days</td>
                  <td>Monthly simple payout, never compounds</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <p className="help" style={{ marginTop: 16 }}>
          All returns and balances are simulated. The plans are proposed commercial terms, not live deposit products.
        </p>
      </div>
    </main>
  );
}
