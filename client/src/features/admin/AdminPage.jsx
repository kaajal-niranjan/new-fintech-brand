import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import Icon from "../../components/Icon.jsx";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import Modal from "../../components/ui/Modal.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import { useApp } from "../../context/useApp.js";
import { fromCents, initials, money, pct, shortDate, toCents } from "../../lib/format.js";
import { planShortLabel } from "../../lib/plans.js";
import { confirmDialog, toast } from "../../ui/feedback.js";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "Investors" },
  { id: "withdrawals", label: "Withdrawals" },
  { id: "deposits", label: "Deposits" },
  { id: "settings", label: "Settings" }
];

const centsFromInput = (value) => {
  const parsed = toCents(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const RATE_FIELDS = [
  ["monthlyRatePct", "Flexible"],
  ["lockedRatePct", "Locked"],
  ["starterRatePct", "Starter 5%"],
  ["starter7RatePct", "Starter 7%"],
  ["growth5RatePct", "Growth 5%"],
  ["growthRatePct", "Growth 7%"]
];

function SettingsForm({ config, busy, onSave }) {
  const [form, setForm] = useState(() => ({
    brand: config.brand,
    monthlyRatePct: String(config.monthlyRatePct),
    lockedRatePct: String(config.lockedRatePct),
    starterRatePct: String(config.starterRatePct),
    starter7RatePct: String(config.starter7RatePct),
    growth5RatePct: String(config.growth5RatePct),
    growthRatePct: String(config.growthRatePct),
    starterMin: fromCents(config.starterMinCents).toFixed(2),
    starterMax: fromCents(config.starterMaxCents).toFixed(2),
    growthMin: fromCents(config.growthMinCents).toFixed(2),
    growthMax: fromCents(config.growthMaxCents).toFixed(2),
    lockPeriodDays: String(config.lockPeriodDays),
    minDeposit: fromCents(config.minDepositCents).toFixed(2),
    minWithdraw: fromCents(config.minWithdrawCents).toFixed(2),
    maxDeposit: fromCents(config.maxDepositCents).toFixed(2),
    minWalletTopUp: fromCents(config.minWalletTopUpCents).toFixed(2),
    cardFeePct: String(config.cardFeePct),
    paymentMode: config.paymentMode,
    stripeLink: config.stripeLink || "",
    supportEmail: config.supportEmail,
    locale: config.locale
  }));

  function field(name) {
    return {
      value: form[name],
      onChange: (event) => setForm((current) => ({ ...current, [name]: event.target.value }))
    };
  }

  function buildPayload() {
    const brand = form.brand.trim();
    if (!brand) return { error: "Brand name is required." };
    for (const [key, label] of RATE_FIELDS) {
      const value = Number(form[key]);
      if (!(value >= 0 && value <= 25)) return { error: `${label} monthly rate must be between 0 and 25%.` };
    }
    const lockDays = Number(form.lockPeriodDays);
    if (!(Number.isInteger(lockDays) && lockDays >= 1 && lockDays <= 3650)) {
      return { error: "Lock-in period must be between 1 and 3650 days." };
    }
    const cardFeePct = Number(form.cardFeePct);
    if (!(cardFeePct >= 0 && cardFeePct <= 25)) return { error: "Card fee must be between 0 and 25%." };

    const starterMinCents = centsFromInput(form.starterMin);
    const starterMaxCents = centsFromInput(form.starterMax);
    const growthMinCents = centsFromInput(form.growthMin);
    const growthMaxCents = centsFromInput(form.growthMax);
    const minDepositCents = centsFromInput(form.minDeposit);
    const minWithdrawCents = centsFromInput(form.minWithdraw);
    const maxDepositCents = centsFromInput(form.maxDeposit);
    const minWalletTopUpCents = centsFromInput(form.minWalletTopUp);

    if (starterMinCents >= starterMaxCents) return { error: "Starter minimum must be lower than the maximum." };
    if (growthMinCents >= growthMaxCents) return { error: "Growth minimum must be lower than the maximum." };
    if (minDepositCents > maxDepositCents) return { error: "Maximum deposit must be at least the minimum." };

    const supportEmail = form.supportEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) return { error: "Enter a valid support email." };

    const stripeLink = form.stripeLink.trim();
    if (stripeLink && !/^https:\/\//i.test(stripeLink)) {
      return { error: "Stripe links must start with https://." };
    }

    return {
      payload: {
        brand,
        monthlyRatePct: Number(form.monthlyRatePct),
        lockedRatePct: Number(form.lockedRatePct),
        lockPeriodDays: lockDays,
        starterRatePct: Number(form.starterRatePct),
        starter7RatePct: Number(form.starter7RatePct),
        starterMinCents,
        starterMaxCents,
        growth5RatePct: Number(form.growth5RatePct),
        growthRatePct: Number(form.growthRatePct),
        growthMinCents,
        growthMaxCents,
        minDepositCents,
        minWithdrawCents,
        maxDepositCents,
        cardFeePct,
        minWalletTopUpCents,
        paymentMode: form.paymentMode,
        stripeLink,
        supportEmail,
        locale: form.locale.trim() || "en-IN"
      }
    };
  }

  function onSubmit(event) {
    event.preventDefault();
    const result = buildPayload();
    if (result.error) {
      toast(result.error, "error");
      return;
    }
    onSave(result.payload);
  }

  return (
    <form id="settingsForm" className="split" onSubmit={onSubmit}>
      <div className="card">
        <div className="card-title"><h3>Platform settings</h3></div>
        <div className="grid grid-2" style={{ gap: 14 }}>
          <div className="field">
            <label htmlFor="setBrand">Brand name</label>
            <input id="setBrand" className="input" type="text" maxLength="60" {...field("brand")} />
          </div>
          <div className="field">
            <label htmlFor="setCurrency">Display currency</label>
            <input id="setCurrency" className="input" type="text" value="USDT" readOnly />
            <p className="help">Tether (USDT). Server balances are stored in integer cents.</p>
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
            <p className="help">Default is 7%. The locked plan pays a simple monthly payout, not compound.</p>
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
            <input id="setStarterMin" className="input" type="number" min="0" step="0.01" {...field("starterMin")} />
          </div>
          <div className="field">
            <label htmlFor="setStarterMax">Starter max (USDT)</label>
            <input id="setStarterMax" className="input" type="number" min="0.01" step="0.01" {...field("starterMax")} />
          </div>
          <div className="field">
            <label htmlFor="setGrowthMin">Growth min (USDT)</label>
            <input id="setGrowthMin" className="input" type="number" min="0" step="0.01" {...field("growthMin")} />
          </div>
          <div className="field">
            <label htmlFor="setGrowthMax">Growth max (USDT)</label>
            <input id="setGrowthMax" className="input" type="number" min="0.01" step="0.01" {...field("growthMax")} />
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
        <div className="grid grid-3" style={{ gap: 14 }}>
          <div className="field">
            <label htmlFor="setMinTopUp">Min wallet top-up (USDT)</label>
            <input id="setMinTopUp" className="input" type="number" min="0" step="0.01" {...field("minWalletTopUp")} />
          </div>
          <div className="field">
            <label htmlFor="setCardFee">Credit-card fee (%)</label>
            <input id="setCardFee" className="input" type="number" min="0" max="25" step="0.1" {...field("cardFeePct")} />
          </div>
          <div className="field">
            <label htmlFor="setLocale">Locale</label>
            <input id="setLocale" className="input" type="text" maxLength="20" {...field("locale")} />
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
          <Icon name="alert" />
          <div>Never paste a Stripe <b>secret</b> key here. Only publishable keys and Payment Links are safe in a browser.</div>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
        <p className="help center" style={{ marginTop: 12 }}>Changes apply immediately across the demo.</p>
      </div>
    </form>
  );
}

export default function AdminPage() {
  const { config } = useApp();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("overview");
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin"],
    queryFn: api.adminOverview,
    refetchOnWindowFocus: false
  });

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin"] }),
      queryClient.invalidateQueries({ queryKey: ["session"] }),
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
      queryClient.invalidateQueries({ queryKey: ["config"] })
    ]);
  }

  async function run(task, message) {
    setBusy(true);
    try {
      const result = await task();
      await refreshAll();
      if (message) toast(message);
      return result;
    } catch (ex) {
      toast(ex.message, "error");
      return null;
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) return <Spinner label="Loading admin console…" />;

  if (error || !data) {
    return (
      <main className="app">
        <div className="container">
          <div className="notice warn">
            <Icon name="alert" />
            <div>
              <b>Could not load the admin console.</b> {error ? error.message : "Please refresh and try again."}
            </div>
          </div>
        </div>
      </main>
    );
  }

  const users = data.users;
  const ledger = data.transactions;
  const withdrawals = data.withdrawals;
  const deposits = data.deposits;
  const stats = data.stats;

  async function creditUser(user) {
    const ok = await confirmDialog({
      title: "Credit one month of interest?",
      message: `${user.name} will receive one month of interest on the current plan balance. Locked-plan interest is a simple payout and is not added to principal.`,
      confirmText: "Credit interest"
    });
    if (!ok) return;
    await run(async () => {
      const result = await api.adminCreditInterest(user.id);
      toast(`Credited ${money(result.creditedCents)} to ${user.name}.`);
      return result;
    });
  }

  async function saveAdjust() {
    if (!ask) return;
    const value = Number(ask.value);
    if (!Number.isFinite(value) || value === 0) {
      toast("Enter a non-zero number.", "error");
      return;
    }
    const deltaCents = Math.round(value * 100);
    if (deltaCents === 0) {
      toast("Amount is too small.", "error");
      return;
    }
    const target = ask.user;
    setAsk(null);
    await run(
      () => api.adminAdjust(target.id, { deltaCents, note: "Manual admin adjustment" }),
      `Balance adjusted by ${money(deltaCents)}.`
    );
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
    await run(
      () => api.adminSetStatus(user.id, suspending ? "suspended" : "active"),
      suspending ? "Investor suspended." : "Investor activated."
    );
  }

  async function approveWithdrawal(tx) {
    const ok = await confirmDialog({
      title: "Approve withdrawal?",
      message: `Confirm that the payout of ${money(tx.amountCents)} has been sent. The withdrawal will be marked completed.`,
      confirmText: "Approve payout"
    });
    if (!ok) return;
    await run(() => api.adminApproveWithdrawal(tx.id), "Withdrawal approved.");
  }

  async function rejectWithdrawal(tx) {
    const ok = await confirmDialog({
      title: "Reject withdrawal?",
      message: `The held amount of ${money(tx.amountCents)} will be returned to the investor's available balance.`,
      confirmText: "Reject & refund",
      danger: true
    });
    if (!ok) return;
    await run(() => api.adminRejectWithdrawal(tx.id), "Withdrawal rejected and funds returned.");
  }

  async function markPaid(tx) {
    const ok = await confirmDialog({
      title: "Mark deposit as paid?",
      message: "Use this after the payment has actually been received (e.g. confirmed in Stripe). The balance will be credited.",
      confirmText: "Credit deposit"
    });
    if (!ok) return;
    await run(() => api.adminCompleteDeposit(tx.id), "Deposit credited to investor.");
  }

  async function runAll() {
    const ok = await confirmDialog({
      title: "Accrue interest for all investors?",
      message: "This advances each investor's schedule and credits any full months that are due.",
      confirmText: "Run accrual"
    });
    if (!ok) return;
    await run(async () => {
      const result = await api.adminAccrual();
      toast(`Interest accrual complete · ${money(result.totalCents)} credited.`);
      return result;
    });
  }

  async function resetDemo() {
    const ok = await confirmDialog({
      title: "Reset demo data?",
      message:
        "This deletes all accounts and transactions on the demo server and restores the sample data. You will be signed out.",
      confirmText: "Reset everything",
      danger: true
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api.adminReset();
      queryClient.clear();
      toast("Demo data reset.");
      window.location.hash = "#/";
      window.location.reload();
    } catch (ex) {
      toast(ex.message, "error");
      setBusy(false);
    }
  }

  async function saveSettings(payload) {
    await run(
      async () => {
        const result = await api.adminSaveConfig(payload);
        queryClient.setQueryData(["admin"], (current) => (current ? { ...current, config: result.config } : current));
        return result;
      },
      "Settings saved."
    );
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
            <button className="btn btn-ghost" id="runAllBtn" type="button" onClick={runAll} disabled={busy}>
              Run interest now
            </button>
            <button className="btn btn-danger" id="resetDemoBtn" type="button" onClick={resetDemo} disabled={busy}>
              Reset demo data
            </button>
          </div>
        </div>

        <div className="notice warn">
          <Icon name="alert" />
          <div>
            <b>Demo admin.</b> All data is stored in the demo server database. Actions here are irreversible within
            the demo — use “Reset demo data” to start fresh.
          </div>
        </div>

        <div className="mini-stats">
          <div className="mini"><div className="k">Investors</div><div className="v" id="aStatUsers">{stats.investors}</div></div>
          <div className="mini"><div className="k">Total balances</div><div className="v" id="aStatBalance">{money(stats.totalBalanceCents)}</div></div>
          <div className="mini"><div className="k">Interest paid</div><div className="v" id="aStatInterest" style={{ color: "var(--brand)" }}>{money(stats.totalInterestCents)}</div></div>
          <div className="mini"><div className="k">Pending items</div><div className="v" id="aStatPending">{stats.pendingCount}</div></div>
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
                      const investor = users.find((user) => user.id === tx.userId);
                      const positive =
                        tx.type === "deposit" ||
                        tx.type === "interest" ||
                        tx.type === "wallet_topup" ||
                        (tx.type === "adjustment" && tx.amountCents >= 0);
                      return (
                        <tr key={tx.id}>
                          <td>{investor ? investor.name : "—"}</td>
                          <td style={{ textTransform: "capitalize" }}>{tx.type.replace(/_/g, " ")}</td>
                          <td className={`right mono ${positive ? "amount-pos" : "amount-neg"}`}>
                            {positive ? "+" : "−"}
                            {money(Math.abs(tx.amountCents), { unit: false })}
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
                      return (
                        <tr key={user.id}>
                          <td>
                            <div className="name">
                              <span className="avatar">{initials(user.name)}</span>
                              <div>
                                <b>{user.name}</b>
                                <div className="sub">
                                  {user.email} · {user.locked ? `Locked until ${shortDate(user.lockUntil)}` : planShortLabel(user.plan)}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td><StatusBadge status={user.status} /></td>
                          <td className="right mono">{money(user.balanceCents, { unit: false })}</td>
                          <td className="right mono">{money(user.totalInterestCents, { unit: false })}</td>
                          <td className="right muted nowrap">{shortDate(user.createdAt)}</td>
                          <td className="right nowrap">
                            <button
                              className="btn btn-ghost btn-sm"
                              title="Credit one month of interest"
                              type="button"
                              onClick={() => creditUser(user)}
                              disabled={busy}
                            >
                              + Interest
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              type="button"
                              onClick={() => setAsk({ user, value: "" })}
                              disabled={busy}
                            >
                              Adjust
                            </button>
                            <button
                              className={`btn ${active ? "btn-danger" : "btn-ghost"} btn-sm`}
                              type="button"
                              onClick={() => toggleSuspend(user)}
                              disabled={busy}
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
                  {withdrawals.length ? (
                    withdrawals.map((tx) => {
                      const investor = users.find((user) => user.id === tx.userId);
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
                          <td className="right mono">{money(tx.amountCents, { unit: false })}</td>
                          <td className="right"><StatusBadge status={tx.status} /></td>
                          <td className="right muted nowrap">{shortDate(tx.createdAt)}</td>
                          <td className="right nowrap">
                            {pending ? (
                              <>
                                <button className="btn btn-primary btn-sm" type="button" onClick={() => approveWithdrawal(tx)} disabled={busy}>
                                  Approve
                                </button>
                                <button className="btn btn-danger btn-sm" type="button" onClick={() => rejectWithdrawal(tx)} disabled={busy}>
                                  Reject
                                </button>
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
                  {deposits.length ? (
                    deposits.map((tx) => {
                      const investor = users.find((user) => user.id === tx.userId);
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
                          <td className="right mono">{money(tx.amountCents, { unit: false })}</td>
                          <td className="right"><StatusBadge status={tx.status} /></td>
                          <td className="muted">{tx.note || ""}</td>
                          <td className="right muted nowrap">{shortDate(tx.createdAt)}</td>
                          <td className="right nowrap">
                            {tx.status === "pending" ? (
                              <button className="btn btn-primary btn-sm" type="button" onClick={() => markPaid(tx)} disabled={busy}>
                                Mark paid
                              </button>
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

        <section className={`admin-section${tab === "settings" ? " active" : ""}`} id="tab-settings">
          <SettingsForm config={data.config || config} busy={busy} onSave={saveSettings} />
        </section>
      </div>

      <Modal
        open={Boolean(ask)}
        title="Adjust balance"
        onClose={() => setAsk(null)}
        actions={
          <>
            <button className="btn btn-ghost" type="button" onClick={() => setAsk(null)}>Cancel</button>
            <button className="btn btn-primary" type="button" onClick={saveAdjust} disabled={busy}>Save</button>
          </>
        }
      >
        <p>Enter a positive amount to credit or a negative amount to debit. This records an adjustment transaction.</p>
        <div className="field">
          <label htmlFor="askInput">Amount in USDT (e.g. 5 or -2)</label>
          <input
            className="input"
            id="askInput"
            type="number"
            placeholder="0.00"
            value={ask ? ask.value : ""}
            onChange={(event) => setAsk((current) => (current ? { ...current, value: event.target.value } : current))}
            onKeyDown={(event) => {
              if (event.key === "Enter") saveAdjust();
            }}
          />
          {ask ? <p className="help">Investor: <b>{ask.user.name}</b> · current balance {money(ask.user.balanceCents)}</p> : null}
        </div>
      </Modal>

      <p className="help center" style={{ marginTop: 18 }}>
        Platform rates: flexible {pct(data.config.monthlyRatePct)} · locked {pct(data.config.lockedRatePct)} · card fee{" "}
        {pct(data.config.cardFeePct)}.
      </p>
    </main>
  );
}
