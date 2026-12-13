import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import {
  deposit,
  money,
  normalizePlan,
  payFromWallet,
  pct,
  planDays,
  planLabel,
  planRange,
  planRangeText,
  planRate,
  planShortLabel,
  round2,
  shortDate,
  walletBalance,
  walletFee
} from "../lib/core.js";
import Icon from "../components/Icon.jsx";
import { toast } from "../ui/feedback.js";

function formatInr(n) {
  return `₹${(Number(n) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export default function Deposit() {
  const { user, config, rate, refresh } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const inrRate = Number(rate.rate) > 0 ? Number(rate.rate) : 92.38;

  const requestedRaw = params.get("plan");
  const requestedPay = params.get("pay");
  const initialPlan = user.plan === "locked"
    ? "locked"
    : (requestedRaw && ["flex", "starter", "starter7", "growth5", "growth", "locked"].includes(requestedRaw)
      ? requestedRaw
      : normalizePlan(user.plan));

  const [depPlan, setDepPlan] = useState(initialPlan);
  const [amount, setAmount] = useState("");
  const [amountInr, setAmountInr] = useState("");
  const [method, setMethod] = useState(() => {
    if (config.stripeLink && config.paymentMode === "stripe") return "stripe";
    if (requestedPay === "wallet" && walletBalance(user.id) > 0) return "wallet";
    return "demo";
  });
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const cfg = config;
  const lockDays = planDays();
  const lockName = lockDays === 365 ? "1-year lock-in" : `${lockDays}-day lock-in`;
  const walletBal = walletBalance(user.id);
  const planName = depPlan === "locked" ? lockName : planShortLabel(depPlan);
  const currentRate = planRate(depPlan, { config: cfg });
  const range = planRange(depPlan, { config: cfg });
  const locked = depPlan === "locked";
  const lockDateRaw = new Date();
  lockDateRaw.setDate(lockDateRaw.getDate() + lockDays);
  const lockDate = shortDate(lockDateRaw.toISOString());

  const a = Math.max(0, Number(amount) || 0);
  const fee = method === "stripe" ? walletFee(a, "credit").fee : 0;
  const credited = round2(a - fee);
  const newBalance = user.balance + credited;

  function onUsdtChange(value) {
    setAmount(value);
    setAmountInr(value !== "" && Number(value) > 0 ? (Number(value) * inrRate).toFixed(2) : "");
  }

  function onInrChange(value) {
    setAmountInr(value);
    setAmount(Number(value) > 0 ? (Number(value) / inrRate).toFixed(2) : "");
  }

  function choosePlan(next) {
    if (user.plan === "locked" && next !== "locked") {
      toast("Your existing balance is locked. The new deposit stays in the locked plan until maturity.", "warn");
      return;
    }
    setDepPlan(next);
  }

  function chooseAmount(value) {
    setAmount(value);
    setAmountInr((Number(value) * inrRate).toFixed(2));
  }

  function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (!agree) {
      setError("Please acknowledge the demo disclosure to continue.");
      return;
    }
    const applied = method === "stripe" ? walletFee(a, "credit").credit : a;
    if (!(applied > 0)) {
      setError("Enter a valid deposit amount.");
      return;
    }
    if (applied < range.min) {
      setError(`Minimum for the ${planName} plan is ${money(range.min)}.`);
      return;
    }
    if (applied > range.max) {
      setError(`Maximum for the ${planName} plan is ${money(range.max)}.`);
      return;
    }
    setBusy(true);
    try {
      const planNote = depPlan === "locked" ? lockName : planLabel(depPlan, { config: cfg });
      if (method === "wallet") {
        payFromWallet(user.id, a, depPlan, `Wallet deposit · ${planNote}`);
        toast(`Deposit of ${money(a)} moved from your wallet to the ${planNote} plan.`);
        refresh();
        setTimeout(() => navigate("/dashboard"), 550);
        return;
      }
      if (method === "stripe" && cfg.stripeLink) {
        const feeInfo = walletFee(a, "credit");
        deposit(
          user.id,
          feeInfo.credit,
          `Deposit via Stripe card (2% fee ${money(feeInfo.fee)}) · ${planNote}`,
          { status: "pending", plan: depPlan }
        );
        toast("Redirecting to Stripe checkout…", "warn");
        window.open(cfg.stripeLink, "_blank", "noopener");
        refresh();
        setTimeout(() => navigate("/transactions"), 900);
        return;
      }
      deposit(user.id, a, `Deposit — demo instant credit · ${planNote}`, {
        status: "completed",
        plan: depPlan
      });
      toast(`Deposit of ${money(a)} credited to the ${planNote} plan.`);
      refresh();
      setTimeout(() => navigate("/dashboard"), 500);
    } catch (ex) {
      setError(ex.message);
      setBusy(false);
    }
  }

  const planOptions = [
    { id: "flex", rate: planRate("flex", { config: cfg }), name: "Flexible", meta: "No lock-in" },
    { id: "starter", rate: planRate("starter", { config: cfg }), name: "Starter 5%", meta: `${planRangeText("starter", { config: cfg })} · no lock-in` },
    { id: "starter7", rate: planRate("starter7", { config: cfg }), name: "Starter 7%", meta: `${planRangeText("starter7", { config: cfg })} · no lock-in` },
    { id: "growth5", rate: planRate("growth5", { config: cfg }), name: "Growth 5%", meta: `${planRangeText("growth5", { config: cfg })} · no lock-in` },
    { id: "growth", rate: planRate("growth", { config: cfg }), name: "Growth 7%", meta: `${planRangeText("growth", { config: cfg })} · no lock-in` },
    { id: "locked", rate: cfg.lockedRatePct, name: lockName, meta: `${lockDays}-day lock · monthly simple payout` }
  ];

  return (
    <main className="app">
      <div className="container">
        <div className="page-head">
          <div>
            <h1>Deposit funds</h1>
            <p>Add to your balance and start earning monthly interest.</p>
          </div>
          <div className="page-actions">
            <Link to="/dashboard" className="btn btn-ghost">← Back to dashboard</Link>
          </div>
        </div>

        <div className="notice warn">
          <Icon name="alert" />
          <div>
            <b>Simulation only.</b> Demo deposits are credited instantly and no real payment is taken. When a Stripe
            Payment Link is configured, this page can redirect to a real checkout — but crediting the balance then
            needs a server-side webhook.
          </div>
        </div>

        <form id="depositForm" noValidate onSubmit={onSubmit}>
          <div className="split">
            <div className="card">
              <div className="card-title">
                <div>
                  <h3>How much are you adding?</h3>
                  <div className="sub">
                    Current plan balance: <b id="depBalance">{money(user.balance)}</b>
                  </div>
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="depAmount">Deposit amount (USDT)</label>
                  <div className="input-wrap">
                    <span className="prefix unit">USDT</span>
                    <input
                      id="depAmount"
                      className="input with-unit"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      inputMode="decimal"
                      required
                      value={amount}
                      onChange={(event) => onUsdtChange(event.target.value)}
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="depAmountInr">Deposit amount (INR)</label>
                  <div className="input-wrap">
                    <span className="prefix">₹</span>
                    <input
                      id="depAmountInr"
                      className="input"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      inputMode="decimal"
                      value={amountInr}
                      onChange={(event) => onInrChange(event.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="amount-pills">
                {["10.82", "54.12", "108.25", "541.24"].map((value) => (
                  <button
                    key={value}
                    className="pill"
                    type="button"
                    onClick={() => chooseAmount(value)}
                  >
                    {Number(value).toFixed(2)}
                  </button>
                ))}
              </div>
              <p className="help">
                Minimum <span id="depMin">{money(range.min)}</span> · Maximum{" "}
                <span id="depMax">{money(range.max)}</span> per deposit. INR uses{" "}
                <span>1 USDT = ₹{inrRate.toFixed(2)}</span>.
              </p>

              <div className="field">
                <label>Choose a plan</label>
                <div className="plan-options">
                  {planOptions.map((option) => (
                    <button
                      key={option.id}
                      className={`plan-option${depPlan === option.id ? " active" : ""}`}
                      type="button"
                      aria-pressed={depPlan === option.id ? "true" : "false"}
                      onClick={() => choosePlan(option.id)}
                    >
                      <span className="plan-tick">✓</span>
                      <span className="plan-rate">
                        <b>{pct(option.rate)}</b> <small className="muted tiny">p.m.</small>
                      </span>
                      <span className="plan-name">{option.name}</span>
                      <span className="plan-meta">{option.meta}</span>
                    </button>
                  ))}
                </div>
                <p className="help" id="depRangeHint">
                  {planName} plan · minimum {money(range.min)} · maximum {money(range.max)} per deposit.
                </p>
                {locked ? (
                  <div className="calc-lock-note" id="depLockNote">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
                    <span>
                      This plan applies to your entire demo balance until <b id="depLockDate">{lockDate}</b> at{" "}
                      <b id="depLockedRateNote">{pct(cfg.lockedRatePct)}</b> per month.
                    </span>
                  </div>
                ) : null}
              </div>

              <label className="label" style={{ marginTop: 22 }}>Payment method</label>

              <label className={`pay-method${method === "demo" ? " selected" : ""}`} htmlFor="pmDemo">
                <span className="pm-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>
                </span>
                <span><b>Instant demo credit</b><span>Funds appear immediately · no real charge</span></span>
                <input
                  type="radio"
                  name="pmethod"
                  id="pmDemo"
                  value="demo"
                  checked={method === "demo"}
                  onChange={() => setMethod("demo")}
                />
              </label>

              {walletBal > 0 ? (
                <label className={`pay-method${method === "wallet" ? " selected" : ""}`} htmlFor="pmWallet" id="walletOption">
                  <span className="pm-icon">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13h.01"/></svg>
                  </span>
                  <span>
                    <b>Wallet balance</b>
                    <span id="walletAvailNote">{money(walletBal)} available · no service charge</span>
                  </span>
                  <input
                    type="radio"
                    name="pmethod"
                    id="pmWallet"
                    value="wallet"
                    checked={method === "wallet"}
                    onChange={() => setMethod("wallet")}
                  />
                </label>
              ) : null}

              {cfg.stripeLink ? (
                <label className={`pay-method${method === "stripe" ? " selected" : ""}`} htmlFor="pmStripe" id="stripeOption">
                  <span className="pm-icon">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>
                  </span>
                  <span><b>Card via Stripe</b><span>Credit-card payments carry a 2% service charge</span></span>
                  <input
                    type="radio"
                    name="pmethod"
                    id="pmStripe"
                    value="stripe"
                    checked={method === "stripe"}
                    onChange={() => setMethod("stripe")}
                  />
                </label>
              ) : null}

              {method === "stripe" ? (
                <div className="notice info" id="stripeNote" style={{ marginTop: 16, marginBottom: 0 }}>
                  <Icon name="alert" />
                  <div>
                    Your card is charged the full amount. A <b>2% service charge</b> is deducted, so only the net
                    amount is credited. The deposit stays <b>pending</b> until an administrator confirms it, because a
                    static site can't securely receive Stripe webhooks on its own.
                  </div>
                </div>
              ) : null}
            </div>

            <div className="card">
              <div className="card-title"><h3>Summary</h3></div>
              <div className="summary">
                <div className="row"><span>Selected plan</span><b id="depPlanName">{planName} · {pct(currentRate)} p.m.</b></div>
                <div className="row"><span>Lock-in</span><b id="depLockStatus">{locked ? `${lockDays} days` : "None"}</b></div>
              </div>
              <div className="summary-table">
                <div className="summary-head">
                  <span>Calculation</span>
                  <span>USDT</span>
                  <span>INR</span>
                </div>
                <div className="summary-row">
                  <span>Deposit amount</span>
                  <b id="sumAmount">{money(a, { unit: false })}</b>
                  <b id="sumAmountInr">{formatInr(a * inrRate)}</b>
                </div>
                <div className="summary-row">
                  <span>Processing fee</span>
                  <b id="sumFee">{money(fee, { unit: false })}</b>
                  <b id="sumFeeInr">{formatInr(fee * inrRate)}</b>
                </div>
                <div className="summary-row">
                  <span>Credited to balance</span>
                  <b id="depCredit">{money(credited, { unit: false })}</b>
                  <b id="depCreditInr">{formatInr(credited * inrRate)}</b>
                </div>
                <div className="summary-row">
                  <span>New plan balance</span>
                  <b id="sumNew">{money(newBalance, { unit: false })}</b>
                  <b id="sumNewInr">{formatInr(newBalance * inrRate)}</b>
                </div>
              </div>
              <p className="help" style={{ marginTop: 10 }}>
                INR values use <b>1 USDT = ₹{inrRate.toFixed(2)}</b>.
              </p>

              <label className="checkbox" style={{ marginTop: 18 }}>
                <input
                  type="checkbox"
                  id="depAgree"
                  checked={agree}
                  onChange={(event) => setAgree(event.target.checked)}
                />
                <span>
                  I understand this is a simulation, that no real money is transferred, and that any displayed returns
                  are illustrative rather than guaranteed.
                </span>
              </label>

              <div className="error-text" id="depError">{error}</div>
              <button
                className="btn btn-primary btn-block"
                type="submit"
                id="depBtn"
                style={{ marginTop: 16 }}
                disabled={busy}
              >
                {busy ? "Processing…" : "Confirm deposit"}
              </button>
              <p className="help center" style={{ marginTop: 12 }}>
                Deposits are credited to your available balance instantly in demo mode.
              </p>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
