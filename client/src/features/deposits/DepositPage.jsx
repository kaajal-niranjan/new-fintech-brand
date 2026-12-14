import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../api/client.js";
import Icon from "../../components/Icon.jsx";
import { useApp } from "../../context/useApp.js";
import { inr, money, pct, shortDate, toCents } from "../../lib/format.js";
import {
  normalizePlan,
  planDays,
  planOptionList,
  planRange,
  planRate,
  planShortLabel,
  walletFee
} from "../../lib/plans.js";
import { toast } from "../../ui/feedback.js";

const PLAN_IDS = ["flex", "starter", "starter7", "growth5", "growth", "locked"];
const AMOUNTS = ["10.82", "54.12", "108.25", "541.24"];

export default function DepositPage() {
  const { user, config, rate, refresh, applyUser } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const inrRate = Number(rate.rate) > 0 ? Number(rate.rate) : 92.38;

  const requestedPlan = params.get("plan");
  const requestedPay = params.get("pay");
  const initialPlan =
    user.plan === "locked"
      ? "locked"
      : requestedPlan && PLAN_IDS.includes(requestedPlan)
        ? requestedPlan
        : normalizePlan(user.plan);

  const [plan, setPlan] = useState(initialPlan);
  const [amount, setAmount] = useState("");
  const [amountInr, setAmountInr] = useState("");
  const [method, setMethod] = useState(() => {
    if (config.stripeLink && config.paymentMode === "stripe") return "stripe";
    if (requestedPay === "wallet" && user.walletBalanceCents > 0) return "wallet";
    return "demo";
  });
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const lockDays = planDays(config);
  const lockName = lockDays === 365 ? "1-year lock-in" : `${lockDays}-day lock-in`;
  const lockedPlan = plan === "locked";
  const planName = lockedPlan ? lockName : planShortLabel(plan);
  const currentRate = planRate(plan, config);
  const range = planRange(plan, config);

  const lockDate = (() => {
    const date = new Date();
    date.setDate(date.getDate() + lockDays);
    return date.toISOString();
  })();

  const paidCents = Math.max(0, toCents(amount) || 0);
  const feeCents = method === "stripe" ? walletFee(paidCents, "credit", config).feeCents : 0;
  const creditedCents = paidCents - feeCents;
  const appliedCents = method === "stripe" ? creditedCents : paidCents;
  const newBalanceCents = user.balanceCents + creditedCents;
  const walletCents = user.walletBalanceCents;

  function onUsdtChange(value) {
    setAmount(value);
    setAmountInr(value !== "" && Number(value) > 0 ? (Number(value) * inrRate).toFixed(2) : "");
  }

  function onInrChange(value) {
    setAmountInr(value);
    setAmount(Number(value) > 0 ? (Number(value) / inrRate).toFixed(2) : "");
  }

  function chooseAmount(value) {
    setAmount(value);
    setAmountInr((Number(value) * inrRate).toFixed(2));
  }

  function choosePlan(next) {
    if (user.plan === "locked" && next !== "locked") {
      toast("Your existing balance is locked. The new deposit stays in the locked plan until maturity.", "warn");
      return;
    }
    setPlan(next);
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (!agree) {
      setError("Please acknowledge the demo disclosure to continue.");
      return;
    }
    if (!(paidCents > 0)) {
      setError("Enter a valid deposit amount.");
      return;
    }
    if (method === "stripe" && !(creditedCents > 0)) {
      setError("The service charge is too high for this amount.");
      return;
    }
    if (appliedCents < Number(config.minDepositCents)) {
      setError(`Minimum deposit is ${money(config.minDepositCents)}.`);
      return;
    }
    if (method !== "wallet") {
      if (appliedCents < range.minCents) {
        setError(`Minimum for the ${planName} plan is ${money(range.minCents)}.`);
        return;
      }
      if (appliedCents > range.maxCents) {
        setError(`Maximum for the ${planName} plan is ${money(range.maxCents)}.`);
        return;
      }
    }
    if (method === "wallet" && paidCents > walletCents) {
      setError("Amount exceeds your available wallet balance.");
      return;
    }
    setBusy(true);
    try {
      if (method === "wallet") {
        const result = await api.transferToPlan({ amountCents: paidCents, plan });
        applyUser(result.user);
        await refresh();
        toast(`Deposit of ${money(paidCents)} moved from your wallet to the ${planName} plan.`);
        navigate("/dashboard");
        return;
      }

      const result = await api.createDeposit({ amountCents: paidCents, plan, method });
      applyUser(result.user);
      await refresh();

      if (method === "stripe") {
        const link = /^https:\/\//i.test(config.stripeLink) ? config.stripeLink : null;
        if (link) window.open(link, "_blank", "noopener,noreferrer");
        toast("Deposit recorded as pending. Complete the card payment to have it credited.", "warn");
        navigate("/transactions");
        return;
      }

      toast(`Deposit of ${money(result.creditedCents)} credited to the ${planName} plan.`);
      navigate("/dashboard");
    } catch (ex) {
      setError(ex.message);
      setBusy(false);
    }
  }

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
                    Current plan balance: <b id="depBalance">{money(user.balanceCents)}</b>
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
                {AMOUNTS.map((value) => (
                  <button key={value} className="pill" type="button" onClick={() => chooseAmount(value)}>
                    {Number(value).toFixed(2)}
                  </button>
                ))}
              </div>
              <p className="help">
                Minimum <span id="depMin">{money(range.minCents)}</span> · Maximum{" "}
                <span id="depMax">{money(range.maxCents)}</span> per deposit. INR uses{" "}
                <span>1 USDT = ₹{inrRate.toFixed(2)}</span>.
              </p>

              <div className="field">
                <label>Choose a plan</label>
                <div className="plan-options">
                  {planOptionList(config).map((option) => (
                    <button
                      key={option.id}
                      className={`plan-option${plan === option.id ? " active" : ""}`}
                      type="button"
                      aria-pressed={plan === option.id ? "true" : "false"}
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
                  {planName} plan · minimum {money(range.minCents)} · maximum {money(range.maxCents)} per deposit.
                </p>
                {lockedPlan ? (
                  <div className="calc-lock-note" id="depLockNote">
                    <Icon name="lock" size={16} />
                    <span>
                      This plan applies to your entire demo balance until <b id="depLockDate">{shortDate(lockDate)}</b>{" "}
                      at <b id="depLockedRateNote">{pct(config.lockedRatePct)}</b> per month.
                    </span>
                  </div>
                ) : null}
              </div>

              <label className="label" style={{ marginTop: 22 }}>Payment method</label>

              <label className={`pay-method${method === "demo" ? " selected" : ""}`} htmlFor="pmDemo">
                <span className="pm-icon">
                  <Icon name="bolt" size={20} />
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

              {walletCents > 0 ? (
                <label className={`pay-method${method === "wallet" ? " selected" : ""}`} htmlFor="pmWallet" id="walletOption">
                  <span className="pm-icon">
                    <Icon name="wallet" size={20} />
                  </span>
                  <span>
                    <b>Wallet balance</b>
                    <span id="walletAvailNote">{money(walletCents)} available · no service charge</span>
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

              {config.stripeLink ? (
                <label className={`pay-method${method === "stripe" ? " selected" : ""}`} htmlFor="pmStripe" id="stripeOption">
                  <span className="pm-icon">
                    <Icon name="wallet" size={20} />
                  </span>
                  <span><b>Card via Stripe</b><span>Credit-card payments carry a {pct(config.cardFeePct)} service charge</span></span>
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
                    Your card is charged the full amount. A <b>{pct(config.cardFeePct)} service charge</b> is deducted, so
                    only the net amount is credited. The deposit stays <b>pending</b> until an administrator confirms it.
                  </div>
                </div>
              ) : null}
            </div>

            <div className="card">
              <div className="card-title"><h3>Summary</h3></div>
              <div className="summary">
                <div className="row"><span>Selected plan</span><b id="depPlanName">{planName} · {pct(currentRate)} p.m.</b></div>
                <div className="row"><span>Lock-in</span><b id="depLockStatus">{lockedPlan ? `${lockDays} days` : "None"}</b></div>
              </div>
              <div className="summary-table">
                <div className="summary-head">
                  <span>Calculation</span>
                  <span>USDT</span>
                  <span>INR</span>
                </div>
                <div className="summary-row">
                  <span>Deposit amount</span>
                  <b id="sumAmount">{money(paidCents, { unit: false })}</b>
                  <b id="sumAmountInr">{inr(paidCents, inrRate)}</b>
                </div>
                <div className="summary-row">
                  <span>Processing fee</span>
                  <b id="sumFee">{money(feeCents, { unit: false })}</b>
                  <b id="sumFeeInr">{inr(feeCents, inrRate)}</b>
                </div>
                <div className="summary-row">
                  <span>Credited to balance</span>
                  <b id="depCredit">{money(creditedCents, { unit: false })}</b>
                  <b id="depCreditInr">{inr(creditedCents, inrRate)}</b>
                </div>
                <div className="summary-row">
                  <span>New plan balance</span>
                  <b id="sumNew">{money(newBalanceCents, { unit: false })}</b>
                  <b id="sumNewInr">{inr(newBalanceCents, inrRate)}</b>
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
