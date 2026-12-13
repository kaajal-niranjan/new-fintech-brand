import { useState } from "react";
import { useApp } from "../context/AppContext.jsx";
import {
  accrueAll,
  adjustBalance,
  allTx,
  approveWithdraw,
  completeDeposit,
  creditInterestNow,
  initials,
  loadDB,
  money,
  planShortLabel,
  rejectWithdraw,
  resetDB,
  setConfig,
  shortDate,
  updateUser
} from "../lib/core.js";
import { confirmDialog, toast } from "../ui/feedback.js";

const STATUS_LABELS = {
  active: "Active",
  suspended: "Suspended",
  completed: "Completed",
  pending: "Pending",
  rejected: "Declined"
};

function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{STATUS_LABELS[status] || status}</span>;
}

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "Investors" },
  { id: "withdrawals", label: "Withdrawals" },
  { id: "deposits", label: "Deposits" },
  { id: "settings", label: "Settings" }
];

const FIELD_DEFAULTS = (config) => ({
  brand: config.brand,
  monthlyRatePct: config.monthlyRatePct,
  lockedRatePct: config.lockedRatePct,
  starterRatePct: config.starterRatePct,
  starter7RatePct: config.starter7RatePct,
  growth5RatePct: config.growth5RatePct,
  growthRatePct: config.growthRatePct,
  starterMinUsdt: config.starterMinUsdt,
  starterMaxUsdt: config.starterMaxUsdt,
  growthMinUsdt: config.growthMinUsdt,
  growthMaxUsdt: config.growthMaxUsdt,
  lockPeriodDays: config.lockPeriodDays,
  minDeposit: config.minDeposit,
  minWithdraw: config.minWithdraw,
  maxDeposit: config.maxDeposit,
  paymentMode: config.paymentMode,
  stripeLink: config.stripeLink || "",
  supportEmail: config.supportEmail
});

export default function Admin() {
  const { config, refresh } = useApp();
  const [tab, setTab] = useState("overview");
  const [ask, setAsk] = useState(null);
  const [settings, setSettings] = useState(() => FIELD_DEFAULTS(config));

  const db = loadDB();
  const users = db.users.filter((user) => user.role === "user");
  const totalBalance = users.reduce((sum, user) => sum + user.balance, 0);
  const totalInterest = users.reduce((sum, user) => sum + (user.totalInterest || 0), 0);
  const pendingWd = db.transactions.filter((tx) => tx.type === "withdraw" && tx.status === "pending");
  const pendingDep = db.transactions.filter((tx) => tx.type === "deposit" && tx.status === "pending");
  const withdrawalRows = db.transactions
    .filter((tx) => tx.type === "withdraw")
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const depositRows = db.transactions
    .filter((tx) => tx.type === "deposit")
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const ledger = allTx();

  function field(name) {
    return {
      value: settings[name],
      onChange: (event) => setSettings((current) => ({ ...current, [name]: event.target.value }))
    };
  }

  async function creditUser(userId) {
    const ok = await confirmDialog({
      title: "Credit monthly interest?",
      message:
        "This credits one month of interest to this investor. Locked-plan interest is recorded as a simple payout and is not added to principal.",
      confirmText: "Credit interest"
    });
    if (!ok) return;
    const tx = creditInterestNow(userId);
    toast(tx ? `Credited ${money(tx.amount)}.` : "Nothing to credit (zero balance).", tx ? "success" : "warn");
    refresh();
  }

  function openAdjust(userId) {
    setAsk({ userId, value: "" });
  }

  function saveAdjust() {
    if (!ask) return;
    const value = Number(ask.value);
    if (!Number.isFinite(value) || value === 0) {
      toast("Enter a non-zero number.", "error");
      return;
    }
    adjustBalance(ask.userId, value, "Manual admin adjustment");
    toast(`Balance adjusted by ${money(value)}.`);
    setAsk(null);
    refresh();
  }

  async function toggleSuspend(user) {
    const suspending = user.status === "active";
    const ok = await confirmDialog({
      title: suspending ? "Suspend investor?" : "Reactivate investor?",
      message: suspending
        ? "A suspended investor cannot sign in and stops accruing interest."
        : "This investor will be able to sign in and accrue interest again.",
      confirmText: suspending ? "Suspend" : "Activate",
      danger: suspending
    });
    if (!ok) return;
    updateUser(
      user.id,
      suspending ? { status: "suspended" } : { status: "active", lastInterestAt: new Date().toISOString() }
    );
    toast(suspending ? "Investor suspended." : "Investor activated.", suspending ? "warn" : "success");
    refresh();
  }

  async function approve(txId) {
    const ok = await confirmDialog({
      title: "Approve withdrawal?",
      message: "Confirm that the payout has been sent. The hold is released and the withdrawal is marked completed.",
      confirmText: "Approve payout"
    });
    if (!ok) return;
    approveWithdraw(txId);
    toast("Withdrawal approved.");
    refresh();
  }

  async function reject(txId) {
    const ok = await confirmDialog({
      title: "Reject withdrawal?",
      message: "The held amount will be returned to the investor's available balance.",
      confirmText: "Reject & refund",
      danger: true
    });
    if (!ok) return;
    rejectWithdraw(txId);
    toast("Withdrawal rejected and funds returned.", "warn");
    refresh();
  }

  async function markPaid(txId) {
    const ok = await confirmDialog({
      title: "Mark deposit as paid?",
      message:
        "Use this after the payment has actually been received (e.g. confirmed in Stripe). The balance will be credited.",
      confirmText: "Credit deposit"
    });
    if (!ok) return;
    completeDeposit(txId);
    toast("Deposit credited to investor.");
    refresh();
  }

  async function runAll() {
    const ok = await confirmDialog({
      title: "Accrue interest for all investors?",
      message: "This advances each investor's schedule and credits any full months that are due.",
      confirmText: "Run accrual"
    });
    if (!ok) return;
    accrueAll();
    toast("Interest accrual complete.");
    refresh();
  }

  async function resetDemo() {
    const ok = await confirmDialog({
      title: "Reset demo data?",
      message:
        "This deletes all accounts and transactions from this browser and restores the sample data. You will be signed out.",
      confirmText: "Reset everything",
      danger: true
    });
    if (!ok) return;
    resetDB();
    window.location.hash = "#/";
    window.location.reload();
  }

  function saveSettings(event) {
    event.preventDefault();
    const rate = Number(settings.monthlyRatePct);
    const lockedRate = Number(settings.lockedRatePct);
    const starterRate = Number(settings.starterRatePct);
    const starter7Rate = Number(settings.starter7RatePct);
    const growth5Rate = Number(settings.growth5RatePct);
    const growthRate = Number(settings.growthRatePct);
    const starterMin = Math.max(0, Number(settings.starterMinUsdt) || 0);
    const starterMax = Math.max(0.01, Number(settings.starterMaxUsdt) || 0);
    const growthMin = Math.max(0, Number(settings.growthMinUsdt) || 0);
    const growthMax = Math.max(0.01, Number(settings.growthMaxUsdt) || 0);
    const lockDays = Number(settings.lockPeriodDays);
    if (!(rate >= 0 && rate <= 25)) return toast("Flexible monthly rate must be between 0 and 25%.", "error");
    if (!(lockedRate >= 0 && lockedRate <= 25)) return toast("Locked monthly rate must be between 0 and 25%.", "error");
    if (!(starterRate >= 0 && starterRate <= 25)) return toast("Starter 5% monthly rate must be between 0 and 25%.", "error");
    if (!(starter7Rate >= 0 && starter7Rate <= 25)) return toast("Starter 7% monthly rate must be between 0 and 25%.", "error");
    if (!(growth5Rate >= 0 && growth5Rate <= 25)) return toast("Growth 5% monthly rate must be between 0 and 25%.", "error");
    if (!(growthRate >= 0 && growthRate <= 25)) return toast("Growth 7% monthly rate must be between 0 and 25%.", "error");
    if (!(lockDays >= 1 && lockDays <= 3650)) return toast("Lock-in period must be between 1 and 3650 days.", "error");
    if (starterMin >= starterMax) return toast("Starter minimum must be lower than the maximum.", "error");
    if (growthMin >= growthMax) return toast("Growth minimum must be lower than the maximum.", "error");
    setConfig({
      brand: settings.brand.trim() || "New Fintech Brand",
      monthlyRatePct: rate,
      lockedRatePct: lockedRate,
      starterRatePct: starterRate,
      starter7RatePct: starter7Rate,
      growth5RatePct: growth5Rate,
      growthRatePct: growthRate,
      starterMinUsdt: starterMin,
      starterMaxUsdt: starterMax,
      growthMinUsdt: growthMin,
      growthMaxUsdt: growthMax,
      lockPeriodDays: lockDays,
      minDeposit: Math.max(0, Number(settings.minDeposit) || 0),
      minWithdraw: Math.max(0, Number(settings.minWithdraw) || 0),
      maxDeposit: Math.max(1, Number(settings.maxDeposit) || 10824.85),
      currency: "USDT",
      paymentMode: settings.paymentMode,
      stripeLink: settings.stripeLink.trim(),
      supportEmail: settings.supportEmail.trim()
    });
    toast("Settings saved.");
    refresh();
  }

  return (
    <main className="app">
      <div className="container">
        <div className="page-head">
          <div>
            <h1>Admin console</h1>
            <p>Manage investors, interest, deposits and payouts.</p>
          </div>
          <div className="page-actions">
            <button className="btn btn-ghost" id="runAllBtn" type="button" onClick={runAll}>
              Run interest now
            </button>
            <button className="btn btn-danger" id="resetDemoBtn" type="button" onClick={resetDemo}>
              Reset demo data
            </button>
          </div>
        </div>

        <div className="notice warn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5"/><path d="M12 17.5h.01"/></svg>
          <div>
            <b>Demo admin.</b> All data is stored in this browser. Actions here are irreversible within the demo — use
            “Reset demo data” to start fresh.
          </div>
        </div>

        <div className="mini-stats">
          <div className="mini"><div className="k">Investors</div><div className="v" id="aStatUsers">{users.length}</div></div>
          <div className="mini"><div className="k">Total balances</div><div className="v" id="aStatBalance">{money(totalBalance)}</div></div>
          <div className="mini"><div className="k">Interest paid</div><div className="v" id="aStatInterest" style={{ color: "var(--brand)" }}>{money(totalInterest)}</div></div>
          <div className="mini"><div className="k">Pending items</div><div className="v" id="aStatPending">{pendingWd.length + pendingDep.length}</div></div>
        </div>

        <div className="admin-tabs">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? "active" : ""}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        <section className={`admin-section${tab === "overview" ? " active" : ""}`} id="tab-overview">
          <div className="card flat" style={{ padding: 0, overflow: "hidden" }}>
            <div className="card-title" style={{ padding: "20px 22px 0", marginBottom: 14 }}>
              <div><h3>Platform ledger</h3><div className="sub">Most recent activity across all accounts</div></div>
            </div>
            <div className="table-wrap" style={{ border: 0, borderRadius: 0, borderTop: "1px solid var(--line)" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Investor</th>
                    <th>Type</th>
                    <th className="right">Amount (USDT)</th>
                    <th className="right">Status</th>
                    <th className="right">Date</th>
                  </tr>
                </thead>
                <tbody id="allTxBody">
                  {ledger.length ? (
                    ledger.map((tx) => {
                      const investor = db.users.find((user) => user.id === tx.userId);
                      const positive =
                        tx.type === "deposit" ||
                        tx.type === "interest" ||
                        (tx.type === "adjustment" && tx.amount >= 0);
                      return (
                        <tr key={tx.id}>
                          <td>{investor ? investor.name : "—"}</td>
                          <td style={{ textTransform: "capitalize" }}>{tx.type}</td>
                          <td className={`right mono ${positive ? "amount-pos" : "amount-neg"}`}>
                            {positive ? "+" : "−"}
                            {money(Math.abs(tx.amount), { unit: false })}
                          </td>
                          <td className="right"><StatusBadge status={tx.status} /></td>
                          <td className="right muted nowrap">{shortDate(tx.createdAt)}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr><td colSpan="5"><div className="empty">No transactions.</div></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* USERS */}
        <section className={`admin-section${tab === "users" ? " active" : ""}`} id="tab-users">
          <div className="card flat" style={{ padding: 0, overflow: "hidden" }}>
            <div className="card-title" style={{ padding: "20px 22px 0", marginBottom: 14 }}>
              <div><h3>Investors</h3><div className="sub">Credit interest, adjust balances or suspend accounts</div></div>
            </div>
            <div className="table-wrap" style={{ border: 0, borderRadius: 0, borderTop: "1px solid var(--line)" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Investor</th>
                    <th>Status</th>
                    <th className="right">Balance (USDT)</th>
                    <th className="right">Interest (USDT)</th>
                    <th className="right">Joined</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody id="usersBody">
                  {users.length ? (
                    users.map((user) => {
                      const active = user.status === "active";
                      const isLocked = user.plan === "locked" && user.lockUntil && new Date(user.lockUntil) > new Date();
                      return (
                        <tr key={user.id}>
                          <td>
                            <div className="name">
                              <span className="avatar">{initials(user.name)}</span>
                              <div>
                                <b>{user.name}</b>
                                <div className="sub">
                                  {user.email} · {isLocked ? `Locked until ${shortDate(user.lockUntil)}` : planShortLabel(user.plan)}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td><StatusBadge status={user.status} /></td>
                          <td className="right mono">{money(user.balance, { unit: false })}</td>
                          <td className="right mono">{money(user.totalInterest || 0, { unit: false })}</td>
                          <td className="right muted nowrap">{shortDate(user.createdAt)}</td>
                          <td className="right nowrap">
                            <button
                              className="btn btn-ghost btn-sm"
                              title="Credit one month of interest"
                              onClick={() => creditUser(user.id)}
                            >
                              + Interest
                            </button>
                            <button className="btn btn-ghost btn-sm" onClick={() => openAdjust(user.id)}>
                              Adjust
                            </button>
                            <button
                              className={`btn ${active ? "btn-danger" : "btn-ghost"} btn-sm`}
                              onClick={() => toggleSuspend(user)}
                            >
                              {active ? "Suspend" : "Activate"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr><td colSpan="6"><div className="empty">No investors yet.</div></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* WITHDRAWALS */}
        <section className={`admin-section${tab === "withdrawals" ? " active" : ""}`} id="tab-withdrawals">
          <div className="card flat" style={{ padding: 0, overflow: "hidden" }}>
            <div className="card-title" style={{ padding: "20px 22px 0", marginBottom: 14 }}>
              <div><h3>Withdrawal requests</h3><div className="sub">Approve to release the hold, or reject to refund the investor</div></div>
            </div>
            <div className="table-wrap" style={{ border: 0, borderRadius: 0, borderTop: "1px solid var(--line)" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Investor</th>
                    <th className="right">Amount (USDT)</th>
                    <th className="right">Status</th>
                    <th className="right">Requested</th>
                    <th className="right">Action</th>
                  </tr>
                </thead>
                <tbody id="wdBody">
                  {withdrawalRows.length ? (
                    withdrawalRows.map((tx) => {
                      const investor = db.users.find((user) => user.id === tx.userId);
                      const pending = tx.status === "pending";
                      const payout = tx.payout;
                      const hasPayout = payout && (payout.account || payout.bank);
                      return (
                        <tr key={tx.id}>
                          <td>
                            {investor ? (
                              <>
                                <b>{investor.name}</b>
                                <div className="sub">{investor.email}</div>
                              </>
                            ) : "—"}
                            {hasPayout ? (
                              <div className="sub" style={{ marginTop: 6, lineHeight: 1.55 }}>
                                <b style={{ color: "var(--text)" }}>Bank transfer</b><br />
                                {payout.name || "—"}<br />
                                A/C {payout.account || "—"} · {payout.bank || "—"}<br />
                                IFSC {payout.ifsc || "—"} · {payout.mobile || "—"}
                              </div>
                            ) : null}
                          </td>
                          <td className="right mono">{money(tx.amount, { unit: false })}</td>
                          <td className="right"><StatusBadge status={tx.status} /></td>
                          <td className="right muted nowrap">{shortDate(tx.createdAt)}</td>
                          <td className="right nowrap">
                            {pending ? (
                              <>
                                <button className="btn btn-primary btn-sm" onClick={() => approve(tx.id)}>Approve</button>
                                <button className="btn btn-danger btn-sm" onClick={() => reject(tx.id)}>Reject</button>
                              </>
                            ) : (
                              <span className="muted tiny">No action</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr><td colSpan="5"><div className="empty">No withdrawal requests.</div></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* DEPOSITS */}
        <section className={`admin-section${tab === "deposits" ? " active" : ""}`} id="tab-deposits">
          <div className="card flat" style={{ padding: 0, overflow: "hidden" }}>
            <div className="card-title" style={{ padding: "20px 22px 0", marginBottom: 14 }}>
              <div><h3>Deposits</h3><div className="sub">Confirm pending deposits (e.g. after a Stripe payment)</div></div>
            </div>
            <div className="table-wrap" style={{ border: 0, borderRadius: 0, borderTop: "1px solid var(--line)" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Investor</th>
                    <th className="right">Amount (USDT)</th>
                    <th className="right">Status</th>
                    <th>Note</th>
                    <th className="right">Date</th>
                    <th className="right">Action</th>
                  </tr>
                </thead>
                <tbody id="depBody">
                  {depositRows.length ? (
                    depositRows.map((tx) => {
                      const investor = db.users.find((user) => user.id === tx.userId);
                      return (
                        <tr key={tx.id}>
                          <td>
                            {investor ? (
                              <>
                                <b>{investor.name}</b>
                                <div className="sub">{investor.email}</div>
                              </>
                            ) : "—"}
                          </td>
                          <td className="right mono">{money(tx.amount, { unit: false })}</td>
                          <td className="right"><StatusBadge status={tx.status} /></td>
                          <td className="muted">{tx.note || ""}</td>
                          <td className="right muted nowrap">{shortDate(tx.createdAt)}</td>
                          <td className="right nowrap">
                            {tx.status === "pending" ? (
                              <button className="btn btn-primary btn-sm" onClick={() => markPaid(tx.id)}>Mark paid</button>
                            ) : (
                              <span className="muted tiny">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr><td colSpan="6"><div className="empty">No deposits yet.</div></td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* SETTINGS */}
        <section className={`admin-section${tab === "settings" ? " active" : ""}`} id="tab-settings">
          <form id="settingsForm" className="split" onSubmit={saveSettings}>
            <div className="card">
              <div className="card-title"><h3>Platform settings</h3></div>
              <div className="grid grid-2" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="setBrand">Brand name</label>
                  <input id="setBrand" className="input" type="text" {...field("brand")} />
                </div>
                <div className="field">
                  <label htmlFor="setCurrency">Display currency</label>
                  <input id="setCurrency" className="input" type="text" value="USDT" readOnly />
                  <p className="help">
                    Tether (USDT). Balances were converted from the original rupee figures at ₹92.38 per USDT (9 Dec
                    2026).
                  </p>
                </div>
              </div>
              <div className="grid grid-2" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="setRate">Flexible monthly rate (%)</label>
                  <div className="input-wrap">
                    <input id="setRate" className="input" type="number" min="0" max="25" step="0.1" {...field("monthlyRatePct")} />
                    <span className="suffix">% / month</span>
                  </div>
                  <p className="help">Default is 5%. No lock-in.</p>
                </div>
                <div className="field">
                  <label htmlFor="setLockedRate">Locked monthly rate (%)</label>
                  <div className="input-wrap">
                    <input id="setLockedRate" className="input" type="number" min="0" max="25" step="0.1" {...field("lockedRatePct")} />
                    <span className="suffix">% / month</span>
                  </div>
                  <p className="help">Default is 7%. Proposed terms only. The locked plan pays a simple monthly payout, not compound.</p>
                </div>
              </div>
              <div className="grid grid-2" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="setStarterRate">Starter 5% monthly rate (%)</label>
                  <div className="input-wrap">
                    <input id="setStarterRate" className="input" type="number" min="0" max="25" step="0.1" {...field("starterRatePct")} />
                    <span className="suffix">% / month</span>
                  </div>
                  <p className="help">Default is 5%. No lock-in. 100–500 USDT band.</p>
                </div>
                <div className="field">
                  <label htmlFor="setStarter7Rate">Starter 7% monthly rate (%)</label>
                  <div className="input-wrap">
                    <input id="setStarter7Rate" className="input" type="number" min="0" max="25" step="0.1" {...field("starter7RatePct")} />
                    <span className="suffix">% / month</span>
                  </div>
                  <p className="help">Default is 7%. No lock-in. Same 100–500 USDT band.</p>
                </div>
              </div>
              <div className="grid grid-2" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="setGrowth5Rate">Growth 5% monthly rate (%)</label>
                  <div className="input-wrap">
                    <input id="setGrowth5Rate" className="input" type="number" min="0" max="25" step="0.1" {...field("growth5RatePct")} />
                    <span className="suffix">% / month</span>
                  </div>
                  <p className="help">Default is 5%. No lock-in. 500–1,000 USDT band.</p>
                </div>
                <div className="field">
                  <label htmlFor="setGrowthRate">Growth 7% monthly rate (%)</label>
                  <div className="input-wrap">
                    <input id="setGrowthRate" className="input" type="number" min="0" max="25" step="0.1" {...field("growthRatePct")} />
                    <span className="suffix">% / month</span>
                  </div>
                  <p className="help">Default is 7%. No lock-in. Same 500–1,000 USDT band.</p>
                </div>
              </div>
              <div className="grid grid-4" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="setStarterMin">Starter min (USDT)</label>
                  <input id="setStarterMin" className="input" type="number" min="0" step="0.01" {...field("starterMinUsdt")} />
                </div>
                <div className="field">
                  <label htmlFor="setStarterMax">Starter max (USDT)</label>
                  <input id="setStarterMax" className="input" type="number" min="0.01" step="0.01" {...field("starterMaxUsdt")} />
                </div>
                <div className="field">
                  <label htmlFor="setGrowthMin">Growth min (USDT)</label>
                  <input id="setGrowthMin" className="input" type="number" min="0" step="0.01" {...field("growthMinUsdt")} />
                </div>
                <div className="field">
                  <label htmlFor="setGrowthMax">Growth max (USDT)</label>
                  <input id="setGrowthMax" className="input" type="number" min="0.01" step="0.01" {...field("growthMaxUsdt")} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="setLockDays">Lock-in period (days)</label>
                <input id="setLockDays" className="input" type="number" min="1" max="3650" step="1" {...field("lockPeriodDays")} />
                <p className="help">Default is 365 days. Applies to the locked plan in this demo.</p>
              </div>
              <div className="grid grid-3" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="setMinDep">Min deposit (USDT)</label>
                  <input id="setMinDep" className="input" type="number" min="0" step="0.01" {...field("minDeposit")} />
                </div>
                <div className="field">
                  <label htmlFor="setMinWd">Min withdrawal (USDT)</label>
                  <input id="setMinWd" className="input" type="number" min="0" step="0.01" {...field("minWithdraw")} />
                </div>
                <div className="field">
                  <label htmlFor="setMaxDep">Max deposit (USDT)</label>
                  <input id="setMaxDep" className="input" type="number" min="0.01" step="0.01" {...field("maxDeposit")} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="setEmail">Support email</label>
                <input id="setEmail" className="input" type="email" {...field("supportEmail")} />
              </div>
            </div>

            <div className="card">
              <div className="card-title"><h3>Payments</h3></div>
              <div className="field">
                <label htmlFor="setPayMode">Payment mode</label>
                <select id="setPayMode" className="select" {...field("paymentMode")}>
                  <option value="demo">Demo — instant simulated credit</option>
                  <option value="stripe">Stripe — redirect to Payment Link</option>
                </select>
                <p className="help">
                  Demo mode needs no setup. Stripe mode redirects investors to a Payment Link; crediting their balance
                  still requires a backend webhook.
                </p>
              </div>
              <div className="field">
                <label htmlFor="setStripe">Stripe Payment Link URL</label>
                <input id="setStripe" className="input" type="url" placeholder="https://buy.stripe.com/..." {...field("stripeLink")} />
              </div>
              <div className="notice info" style={{ marginTop: 6 }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01"/><path d="M11 12h1v4h1"/></svg>
                <div>Never paste a Stripe <b>secret</b> key here. Only publishable keys and Payment Links are safe in a browser.</div>
              </div>
              <button className="btn btn-primary btn-block" type="submit">Save settings</button>
              <p className="help center" style={{ marginTop: 12 }}>Changes apply immediately across the demo.</p>
            </div>
          </form>
        </section>
      </div>

      {ask ? (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setAsk(null);
          }}
        >
          <div className="modal">
            <h3>Adjust balance</h3>
            <p>Enter a positive amount to credit or a negative amount to debit. This records an adjustment transaction.</p>
            <div className="field">
              <label>Amount in USDT (e.g. 5 or -2)</label>
              <input
                className="input"
                id="askInput"
                type="number"
                placeholder="0.00"
                autoFocus
                value={ask.value}
                onChange={(event) => setAsk({ ...ask, value: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Enter") saveAdjust();
                }}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setAsk(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveAdjust}>Save</button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
