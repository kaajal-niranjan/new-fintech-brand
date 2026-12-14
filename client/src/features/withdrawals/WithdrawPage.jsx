import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api/client.js";
import Icon from "../../components/Icon.jsx";
import { useApp } from "../../context/useApp.js";
import { fromCents, money, pct, shortDate, toCents } from "../../lib/format.js";
import { planRate } from "../../lib/plans.js";
import { toast } from "../../ui/feedback.js";

export default function WithdrawPage() {
  const { user, config, rate, refresh, applyUser } = useApp();
  const navigate = useNavigate();
  const inrRate = Number(rate.rate) > 0 ? Number(rate.rate) : 92.38;

  const [amount, setAmount] = useState("");
  const [amountInr, setAmountInr] = useState("");
  const [name, setName] = useState(user.name || "");
  const [mobile, setMobile] = useState(user.phone || "");
  const [bank, setBank] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [account, setAccount] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const locked = Boolean(user.locked);
  const amountCents = Math.max(0, toCents(amount) || 0);
  const remainingCents = Math.max(0, user.balanceCents - amountCents);

  function onUsdtChange(value) {
    setAmount(value);
    setAmountInr(value !== "" && Number(value) > 0 ? (Number(value) * inrRate).toFixed(2) : "");
  }

  function onInrChange(value) {
    setAmountInr(value);
    setAmount(Number(value) > 0 ? (Number(value) / inrRate).toFixed(2) : "");
  }

  function setMax() {
    const max = fromCents(user.balanceCents);
    setAmount(String(max));
    setAmountInr((max * inrRate).toFixed(2));
  }

  function readPayout() {
    const holder = name.trim();
    const bankName = bank.trim();
    const accountNumber = account.replace(/[\s-]+/g, "");
    const ifscCode = ifsc.trim().toUpperCase();
    let mobileNumber = mobile.replace(/\D/g, "");
    if (mobileNumber.length === 12 && mobileNumber.startsWith("91")) mobileNumber = mobileNumber.slice(2);
    if (mobileNumber.length === 11 && mobileNumber.startsWith("0")) mobileNumber = mobileNumber.slice(1);

    if (holder.length < 2) return { message: "Enter the account holder's full name." };
    if (!/^[6-9]\d{9}$/.test(mobileNumber)) return { message: "Enter a valid 10-digit mobile number." };
    if (bankName.length < 2) return { message: "Enter the bank name." };
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
      return { message: "Enter a valid 11-character IFSC code, e.g. SBIN0001234." };
    }
    if (!/^\d{9,18}$/.test(accountNumber)) return { message: "Enter a valid bank account number (9–18 digits)." };
    return { value: { name: holder, bank: bankName, account: accountNumber, ifsc: ifscCode, mobile: mobileNumber } };
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    const payout = readPayout();
    if (payout.message) {
      setError(payout.message);
      return;
    }
    if (!agree) {
      setError("Please confirm the withdrawal details.");
      return;
    }
    if (!(amountCents > 0)) {
      setError("Enter a valid amount.");
      return;
    }
    if (amountCents < Number(config.minWithdrawCents)) {
      setError(`Minimum withdrawal is ${money(config.minWithdrawCents)}.`);
      return;
    }
    if (amountCents > user.balanceCents) {
      setError("Amount exceeds your available balance.");
      return;
    }
    setBusy(true);
    try {
      const result = await api.requestWithdrawal({ amountCents, payout: payout.value });
      applyUser(result.user);
      await refresh();
      toast(
        `Withdrawal request for ${money(amountCents)} submitted to ${payout.value.bank} (A/C ending ${payout.value.account.slice(-4)}).`
      );
      navigate("/transactions");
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
            <h1>Withdraw funds</h1>
            <p>Request a payout from your available balance. Admin approval releases it.</p>
          </div>
          <div className="page-actions">
            <Link to="/dashboard" className="btn btn-ghost">← Back to dashboard</Link>
          </div>
        </div>

        <div className="notice info">
          <Icon name="alert" />
          <div>
            <b>How withdrawals work.</b> Flexible-plan balances can be requested anytime, subject to review.
            Locked-plan balances stay unavailable until their maturity date. Approved payouts are marked completed;
            rejected requests return the funds to your balance.
          </div>
        </div>

        <form id="withdrawForm" noValidate onSubmit={onSubmit}>
          <div className="split">
            <div className="card">
              <div className="card-title">
                <div>
                  <h3>Request a payout</h3>
                  <div className="sub">
                    Available to withdraw: <b id="wdAvailable">{money(user.balanceCents)}</b>
                  </div>
                </div>
                <span className={`badge ${locked ? "pending" : "completed"}`} id="wdPlanBadge">
                  {locked ? "Locked" : "Available"}
                </span>
              </div>

              <div className="grid grid-2" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="wdAmount">Withdrawal amount (USDT)</label>
                  <div className="input-wrap">
                    <span className="prefix unit">USDT</span>
                    <input
                      id="wdAmount"
                      className="input with-unit"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      inputMode="decimal"
                      style={{ paddingRight: 64 }}
                      required
                      value={amount}
                      onChange={(event) => onUsdtChange(event.target.value)}
                    />
                    <button
                      type="button"
                      className="pill"
                      id="wdMax"
                      style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", padding: "6px 10px" }}
                      onClick={setMax}
                    >
                      MAX
                    </button>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="wdAmountInr">Withdrawal amount (INR)</label>
                  <div className="input-wrap">
                    <span className="prefix">₹</span>
                    <input
                      id="wdAmountInr"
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
              <p className="help">
                Minimum <span id="wdMin">{money(config.minWithdrawCents)}</span> · INR uses{" "}
                <span>1 USDT = ₹{inrRate.toFixed(2)}</span> · Payouts are simulated and reviewed by an administrator.
              </p>

              {locked ? (
                <div className="notice warn" id="wdLockNotice">
                  <Icon name="lock" />
                  <div>
                    This balance is in the locked plan. Early withdrawal is blocked until{" "}
                    <b id="wdLockDate">{shortDate(user.lockUntil)}</b>.
                  </div>
                </div>
              ) : null}

              <div style={{ marginTop: 22 }}>
                <div className="label" style={{ marginBottom: 4 }}>Payout details</div>
                <p className="help" style={{ marginTop: 0, marginBottom: 12 }}>
                  Bank account where the payout should be sent. Details are stored with the withdrawal request on the
                  demo server.
                </p>
                <div className="grid grid-2" style={{ gap: 14 }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="wdName">Account holder name</label>
                    <input
                      id="wdName"
                      className="input"
                      type="text"
                      autoComplete="name"
                      placeholder="Full name as on bank account"
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="wdMobile">Mobile number</label>
                    <input
                      id="wdMobile"
                      className="input"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      required
                      value={mobile}
                      onChange={(event) => setMobile(event.target.value)}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="wdBank">Bank name</label>
                    <input
                      id="wdBank"
                      className="input"
                      type="text"
                      placeholder="e.g. State Bank of India"
                      required
                      value={bank}
                      onChange={(event) => setBank(event.target.value)}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="wdIfsc">IFSC code</label>
                    <input
                      id="wdIfsc"
                      className="input"
                      type="text"
                      maxLength="11"
                      autoCapitalize="characters"
                      spellCheck="false"
                      placeholder="e.g. SBIN0001234"
                      required
                      value={ifsc}
                      onChange={(event) =>
                        setIfsc(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))
                      }
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0, gridColumn: "1/-1" }}>
                    <label htmlFor="wdAccount">Bank account number</label>
                    <input
                      id="wdAccount"
                      className="input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="9–18 digit account number"
                      required
                      value={account}
                      onChange={(event) => setAccount(event.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="summary" style={{ marginTop: 22 }}>
                <div className="row"><span>Plan balance</span><b id="wdBalance">{money(user.balanceCents)}</b></div>
                <div className="row"><span>Requested</span><b id="wdSumAmount">{money(amountCents)}</b></div>
                <div className="row"><span>Remaining after hold</span><b id="wdSumRemaining">{money(remainingCents)}</b></div>
                <div className="row"><span>Payout method</span><b>Bank transfer</b></div>
                <div className="row"><span>Estimated arrival</span><b>1–3 business days</b></div>
              </div>

              <label className="checkbox" style={{ marginTop: 18 }}>
                <input
                  type="checkbox"
                  id="wdAgree"
                  checked={agree}
                  onChange={(event) => setAgree(event.target.checked)}
                />
                <span>
                  I confirm the amount is correct and understand this is a simulated withdrawal, not a real payment.
                </span>
              </label>
            </div>

            <div className="card">
              <div className="card-title"><h3>Before you submit</h3></div>
              <div className="feature" style={{ background: "rgba(37,99,235,.04)", marginBottom: 12 }}>
                <h3 style={{ fontSize: ".92rem" }}>Partial withdrawals are fine</h3>
                <p>
                  You don't need to close your position. Leave the rest invested and it keeps earning at{" "}
                  <span id="wdRate">{pct(planRate(user.plan, config))}</span> per month on your current plan.
                  Locked-plan interest is paid out simply and does not compound.
                </p>
              </div>
              <div className="feature" style={{ background: "rgba(37,99,235,.04)" }}>
                <h3 style={{ fontSize: ".92rem" }}>Interest timing</h3>
                <p>
                  Withdrawing mid-cycle doesn't cancel interest already credited. Future interest is calculated on the
                  new, lower balance.
                </p>
              </div>
              <div className="error-text" id="wdError">{error}</div>
              <button
                className="btn btn-primary btn-block"
                type="submit"
                id="wdBtn"
                style={{ marginTop: 16 }}
                disabled={busy || locked}
              >
                {locked ? `Locked until ${shortDate(user.lockUntil)}` : busy ? "Submitting…" : "Request withdrawal"}
              </button>
              <p className="help center" style={{ marginTop: 12 }}>
                You can track approval status on your activity page.
              </p>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
