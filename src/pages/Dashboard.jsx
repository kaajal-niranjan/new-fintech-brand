import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import {
  addMonths,
  money,
  nextPayout,
  pct,
  planLabel,
  planRate,
  planShortLabel,
  shortDate,
  txForUser,
  walletBalance
} from "../lib/core.js";
import TxRow from "../components/TxRow.jsx";
import Icon from "../components/Icon.jsx";

export default function Dashboard() {
  const { user, config } = useApp();
  const ratePct = planRate(user.plan, { config });
  const rate = ratePct / 100;
  const payout = nextPayout(user);
  const txs = txForUser(user.id);
  const locked = user.plan === "locked" && user.lockUntil && new Date(user.lockUntil) > new Date();
  const statusText = locked ? "Locked" : "Active";
  const nextDate = payout ? shortDate(payout.date.toISOString()) : "—";
  const nextDays = payout ? (payout.days === 0 ? "due today" : `in ${payout.days} day${payout.days === 1 ? "" : "s"}`) : "";

  // 6-month projection
  const values = [];
  let balance = user.balance || 1;
  for (let i = 0; i < 6; i++) {
    if (locked) {
      values.push((user.balance || 0) + (user.balance || 0) * rate * (i + 1));
    } else {
      balance = balance * (1 + rate);
      values.push(balance);
    }
  }
  const max = Math.max(...values);
  const now = new Date();

  return (
    <main className="app">
      <div className="container">
        <div className="page-head">
          <div>
            <h1>Welcome back, <span>{user.name.split(" ")[0]}</span></h1>
            <p>Here's how your capital is performing this cycle.</p>
          </div>
          <div className="page-actions">
            <Link to="/withdraw" className="btn btn-ghost">Withdraw</Link>
            <Link to="/deposit" className="btn btn-primary">+ Deposit funds</Link>
          </div>
        </div>

        {user.role === "admin" ? (
          <div className="notice warn" id="adminHint">
            <Icon name="alert" />
            <div>
              <b>You're signed in as an administrator.</b> Open the{" "}
              <Link className="link" to="/admin">Admin panel</Link> to manage investors, credit interest and approve
              withdrawals.
            </div>
          </div>
        ) : null}

        <div className="split">
          <div>
            <div className="balance-card">
              <div className="deco"></div>
              <div className="label-row">
                <span>Plan balance</span>
                <span className={`badge ${locked ? "pending" : "completed"}`} id="dashStatusBadge">{statusText}</span>
              </div>
              <div className="amount" id="dashBalance">{money(user.balance)}</div>
              <div className="delta" id="dashDelta">
                {locked
                  ? `Earning ${pct(ratePct)} monthly · locked until ${shortDate(user.lockUntil)}`
                  : `Earning ${pct(ratePct)} monthly · ${planShortLabel(user.plan)} plan`}
              </div>
              <div className="actions">
                <Link to="/deposit" className="btn btn-primary btn-sm">Deposit</Link>
                <Link to="/wallet" className="btn btn-ghost btn-sm">Wallet</Link>
                <Link to="/withdraw" className="btn btn-ghost btn-sm">Withdraw</Link>
                <Link to="/transactions" className="btn btn-ghost btn-sm">View activity</Link>
              </div>
            </div>

            <div className="stat-grid" style={{ marginTop: 16 }}>
              <div className="stat-card">
                <div className="k">Total interest earned</div>
                <div className="v" id="dashInterest">{money(user.totalInterest)}</div>
                <div className="s up">Since you joined</div>
              </div>
              <div className="stat-card">
                <div className="k">Total deposited</div>
                <div className="v" id="dashDeposited">{money(user.totalDeposited)}</div>
                <div className="s">Lifetime contributions</div>
              </div>
              <div className="stat-card">
                <div className="k">Wallet balance</div>
                <div className="v" id="dashWallet">{money(walletBalance(user.id))}</div>
                <div className="s"><Link className="link" to="/wallet">Add money or invest →</Link></div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <div>
                <h3>Next interest credit</h3>
                <div className="sub">Automatic monthly credit</div>
              </div>
              <span className="badge interest">Scheduled</span>
            </div>
            <div style={{ fontFamily: "var(--display)", fontSize: "2.2rem", fontWeight: 700, letterSpacing: "-.02em" }} id="dashNextAmount">
              {money(user.balance * rate)}
            </div>
            <div className="muted small">
              Estimated credit at <span id="dashNextRate">{pct(ratePct)}</span>
            </div>
            <div className="summary" style={{ marginTop: 16 }}>
              <div className="row"><span>Plan</span><b id="dashPlan">{locked ? planLabel("locked") : planLabel(user.plan)}</b></div>
              <div className="row"><span>Credit date</span><b id="dashNextDate">{nextDate}</b></div>
              <div className="row"><span>Time remaining</span><b id="dashNextDays">{nextDays}</b></div>
              <div className="row"><span>Current plan balance</span><b id="dashBalanceSmall">{money(user.balance)}</b></div>
              <div className="row"><span>Member since</span><b id="dashMemberSince">{shortDate(user.createdAt)}</b></div>
              <div className="row" style={locked ? undefined : { display: "none" }} id="dashLockRow">
                <span>Locked until</span><b id="dashLockUntil">{locked ? shortDate(user.lockUntil) : "—"}</b>
              </div>
              <div className="row"><span>Interest treatment</span><b id="dashCompounding">{locked ? "Monthly simple payout" : "Monthly compound"}</b></div>
            </div>
            <p className="help" style={{ marginTop: 14 }}>
              Interest is credited on your monthly anniversary. Balances and returns are simulated.
            </p>
          </div>
        </div>

        <div className="split" style={{ marginTop: 20 }}>
          <div className="card flat" style={{ padding: 0, overflow: "hidden" }}>
            <div className="card-title" style={{ padding: "22px 22px 0", marginBottom: 12 }}>
              <div><h3>Recent activity</h3><div className="sub">Your latest transactions</div></div>
              <Link to="/transactions" className="link small">View all →</Link>
            </div>
            <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Transaction</th>
                    <th className="right">Amount (USDT)</th>
                    <th className="right">Status</th>
                    <th className="right">Date</th>
                  </tr>
                </thead>
                <tbody id="recentTx">
                  {txs.length ? (
                    txs.slice(0, 6).map((tx) => <TxRow key={tx.id} tx={tx} />)
                  ) : (
                    <tr>
                      <td colSpan="4">
                        <div className="empty">No activity yet. Make your first deposit to start earning.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <div>
                <h3>6-month projection</h3>
                <div className="sub" id="dashProjectionSub">
                  {locked ? "Principal plus simple interest paid" : "If you don't withdraw"}
                </div>
              </div>
              <span className="badge gold">Est.</span>
            </div>
            <div className="bars" id="projectionBars">
              {values.map((value, index) => {
                const date = addMonths(now, index + 1);
                const height = Math.max(8, Math.round((value / max) * 100));
                const label = date.toLocaleDateString("en-IN", { month: "short" });
                return (
                  <div className="bar-col" title={money(value)} key={index}>
                    <div className="bar" style={{ height: `${height}%` }}></div>
                    <span>{label}</span>
                  </div>
                );
              })}
            </div>
            <p className="help" style={{ marginTop: 12 }} id="dashProjectionNote">
              {locked
                ? `Simple interest at ${pct(ratePct)} monthly on your locked principal, paid out monthly and not reinvested. Illustrative only.`
                : `Compounding at ${pct(ratePct)} monthly on your current balance. Illustrative only.`}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
