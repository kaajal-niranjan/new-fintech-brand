import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../api/client.js";
import Icon from "../../components/Icon.jsx";
import TxRow from "../../components/TxRow.jsx";
import { useApp } from "../../context/useApp.js";
import { money, toCents } from "../../lib/format.js";
import { walletFee } from "../../lib/plans.js";
import { toast } from "../../ui/feedback.js";

const DEMO_EMAIL = "investor@newfintechbrand.demo";
const DEMO_PASSWORD = "Investor123!";

export default function WalletPage() {
  const { user, config, rate, refresh, applyUser, signIn } = useApp();
  const guest = !user;
  const inrRate = Number(rate.rate) > 0 ? Number(rate.rate) : 92.38;

  const [amount, setAmount] = useState("1082.49");
  const [amountInr, setAmountInr] = useState(() => (1082.49 * inrRate).toFixed(2));
  const [method, setMethod] = useState("credit");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const amountRef = useRef(null);

  const { data } = useQuery({
    queryKey: ["transactions", "wallet"],
    queryFn: () => api.transactions({ type: "wallet", limit: 100 }),
    enabled: Boolean(user)
  });
  const txs = data?.items || [];

  const paidCents = Math.max(0, toCents(amount) || 0);
  const feeInfo = walletFee(paidCents, method, config);
  const balanceCents = guest ? 0 : user.walletBalanceCents;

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

  async function demoLogin() {
    setDemoBusy(true);
    try {
      await signIn(DEMO_EMAIL, DEMO_PASSWORD);
      toast("Signed in as the demo investor.");
    } catch (ex) {
      toast(ex.message, "error");
      setDemoBusy(false);
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (!(paidCents > 0)) {
      setError("Enter a valid amount.");
      return;
    }
    if (guest) {
      setError("Sign in to add money. Use “Sign in as demo investor” above for one-click access.");
      return;
    }
    if (paidCents < Number(config.minWalletTopUpCents)) {
      setError(`Minimum wallet top-up is ${money(config.minWalletTopUpCents)}.`);
      return;
    }
    if (paidCents > Number(config.maxDepositCents)) {
      setError(`Maximum top-up is ${money(config.maxDepositCents)}.`);
      return;
    }
    if (!agree) {
      setError("Please acknowledge the demo disclosure to continue.");
      return;
    }
    setBusy(true);
    try {
      const result = await api.topUpWallet({ amountCents: paidCents, method });
      applyUser(result.user);
      await refresh();
      setAgree(false);
      toast(
        method === "credit"
          ? `${money(result.creditCents)} added to wallet. ${money(result.feeCents)} credit-card service charge deducted.`
          : `${money(result.creditCents)} added to wallet. No service charge.`
      );
    } catch (ex) {
      setError(ex.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <div className="container">
        <div className="page-head">
          <div>
            <h1>Wallet</h1>
            <p>Add money, see the card charge before you pay, then move funds into a plan.</p>
          </div>
          <div className="page-actions">
            <Link to="/dashboard" className="btn btn-ghost">← Dashboard</Link>
            <Link to="/deposit?pay=wallet" className="btn btn-primary">Invest from wallet</Link>
          </div>
        </div>

        <div className="notice info">
          <Icon name="alert" />
          <div>
            <b>2% service charge on credit cards.</b> Pay <b>1,082.49 USDT</b> by credit card and{" "}
            <b>1,060.84 USDT</b> is added to your wallet. UPI and debit cards have no service charge.
          </div>
        </div>

        {guest ? (
          <div className="notice warn" id="walletGuestNotice">
            <Icon name="alert" />
            <div>
              <b>Preview mode.</b> You can check the exact card-fee calculation without an account.{" "}
              <button
                className="btn btn-primary btn-sm"
                type="button"
                id="walletDemoLogin"
                style={{ marginLeft: 6 }}
                onClick={demoLogin}
                disabled={demoBusy}
              >
                {demoBusy ? "Signing in…" : "Sign in as demo investor"}
              </button>{" "}
              to add money and keep a balance.
            </div>
          </div>
        ) : null}

        <form id="walletForm" noValidate onSubmit={onSubmit}>
          <div className="split">
            <div className="card">
              <div className="card-title">
                <div>
                  <h3>Add money to your wallet</h3>
                  <div className="sub">
                    Current wallet balance: <b id="walletBalanceInline">{money(balanceCents)}</b>
                  </div>
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: 14 }}>
                <div className="field">
                  <label htmlFor="walletAmount">Amount to pay (USDT)</label>
                  <div className="input-wrap">
                    <span className="prefix unit">USDT</span>
                    <input
                      id="walletAmount"
                      className="input with-unit"
                      type="number"
                      min="0"
                      step="0.01"
                      value={amount}
                      placeholder="0.00"
                      inputMode="decimal"
                      required
                      ref={amountRef}
                      onChange={(event) => onUsdtChange(event.target.value)}
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="walletAmountInr">Amount to pay (INR)</label>
                  <div className="input-wrap">
                    <span className="prefix">₹</span>
                    <input
                      id="walletAmountInr"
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
                {["108.25", "541.24", "1082.49", "5412.43"].map((value) => (
                  <button key={value} className="pill" type="button" onClick={() => chooseAmount(value)}>
                    {Number(value).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    })}
                  </button>
                ))}
              </div>
              <p className="help">
                Minimum <span id="walletMin">{money(config.minWalletTopUpCents)}</span> · Maximum{" "}
                <span id="walletMax">{money(config.maxDepositCents)}</span> per top-up. INR uses{" "}
                <span>1 USDT = ₹{inrRate.toFixed(2)}</span>.
              </p>

              <label className="label" style={{ marginTop: 22 }}>Pay using</label>

              <label className={`pay-method${method === "upi" ? " selected" : ""}`} htmlFor="wUpi">
                <span className="pm-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /></svg>
                </span>
                <span><b>UPI</b><span>No service charge · instant</span></span>
                <input
                  type="radio"
                  name="wmethod"
                  id="wUpi"
                  value="upi"
                  checked={method === "upi"}
                  onChange={() => setMethod("upi")}
                />
              </label>

              <label className={`pay-method${method === "debit" ? " selected" : ""}`} htmlFor="wDebit">
                <span className="pm-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>
                </span>
                <span><b>Debit card</b><span>No service charge · instant</span></span>
                <input
                  type="radio"
                  name="wmethod"
                  id="wDebit"
                  value="debit"
                  checked={method === "debit"}
                  onChange={() => setMethod("debit")}
                />
              </label>

              <label className={`pay-method${method === "credit" ? " selected" : ""}`} htmlFor="wCredit">
                <span className="pm-icon">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /><path d="M6 15h4" /></svg>
                </span>
                <span><b>Credit card</b><span>2% service charge is deducted</span></span>
                <span className="fee-tag" id="walletFeeTag">{feeInfo.pct}% fee</span>
                <input
                  type="radio"
                  name="wmethod"
                  id="wCredit"
                  value="credit"
                  checked={method === "credit"}
                  onChange={() => setMethod("credit")}
                />
              </label>

              <div className="notice info" id="walletFeeNote" style={{ marginTop: 16, marginBottom: 0 }}>
                <Icon name="alert" />
                <div>
                  {method === "credit" ? (
                    <>
                      A {feeInfo.pct}% service charge of <b>{money(feeInfo.feeCents)}</b> is deducted, so{" "}
                      <b>{money(feeInfo.creditCents)}</b> will be added to your wallet.
                    </>
                  ) : (
                    <>
                      No service charge on this method. The full <b>{money(paidCents)}</b> will be added to your wallet.
                    </>
                  )}
                </div>
              </div>

              <label className="checkbox" style={{ marginTop: 18 }}>
                <input
                  type="checkbox"
                  id="walletAgree"
                  checked={agree}
                  onChange={(event) => setAgree(event.target.checked)}
                />
                <span>
                  I understand this is a simulation. No card is charged, no real money moves, and the wallet balance is
                  stored in the demo database.
                </span>
              </label>
              <div className="error-text" id="walletError">{error}</div>
            </div>

            <div>
              <div className="balance-card">
                <div className="deco"></div>
                <div className="label-row">
                  <span>Wallet balance</span>
                  <span className={`badge ${guest ? "pending" : "completed"}`} id="walletStatusBadge">
                    {guest ? "Preview" : "Ready to use"}
                  </span>
                </div>
                <div className="amount" id="walletBalance">{money(balanceCents)}</div>
                <div className="delta">Move wallet funds into a plan to start earning.</div>
                <div className="actions">
                  <button
                    className="btn btn-primary btn-sm"
                    type="button"
                    id="walletFocusBtn"
                    onClick={() => {
                      if (amountRef.current) {
                        amountRef.current.focus();
                        amountRef.current.select();
                      }
                      document.getElementById("walletForm")?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                  >
                    Add money
                  </button>
                  <Link to="/deposit?pay=wallet" className="btn btn-ghost btn-sm">Invest from wallet</Link>
                </div>
              </div>

              <div className="stat-grid two" style={{ marginTop: 16 }}>
                <div className="stat-card">
                  <div className="k">Total added</div>
                  <div className="v" id="walletAdded">{money(user?.totalWalletAddedCents || 0)}</div>
                  <div className="s up">Lifetime wallet top-ups</div>
                </div>
                <div className="stat-card">
                  <div className="k">Card fees paid</div>
                  <div className="v" id="walletFees">{money(user?.totalCardFeesCents || 0)}</div>
                  <div className="s">Credit-card service charges</div>
                </div>
              </div>

              <div className="card" style={{ marginTop: 16 }}>
                <div className="card-title"><h3>Top-up summary</h3></div>
                <div className="summary">
                  <div className="row"><span>You pay</span><b id="walletSumAmount">{money(paidCents)}</b></div>
                  <div className="row"><span>Service charge</span><b id="walletSumFee">{feeInfo.feeCents > 0 ? money(feeInfo.feeCents) : "Free"}</b></div>
                  <div className="row"><span>Added to wallet</span><b className="amount-pos" id="walletSumCredit">{money(feeInfo.creditCents)}</b></div>
                  <div className="row"><span>New wallet balance</span><b id="walletSumNew">{money(balanceCents + feeInfo.creditCents)}</b></div>
                </div>
                <button
                  className="btn btn-primary btn-block"
                  type="submit"
                  id="walletBtn"
                  style={{ marginTop: 16 }}
                  disabled={busy}
                >
                  {busy
                    ? "Adding money…"
                    : guest
                      ? "Sign in to add money"
                      : `Add ${money(feeInfo.creditCents)} to wallet`}
                </button>
                <p className="help center" style={{ marginTop: 12 }}>
                  The service charge is deducted from the amount you pay.
                </p>
              </div>
            </div>
          </div>
        </form>

        <div className="card flat" style={{ marginTop: 20, padding: 0, overflow: "hidden" }}>
          <div className="card-title" style={{ padding: "22px 22px 0", marginBottom: 12 }}>
            <div>
              <h3>Wallet activity</h3>
              <div className="sub">Top-ups and transfers into your plan</div>
            </div>
            <Link to="/transactions" className="link small">All activity →</Link>
          </div>
          <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th className="right">Amount (USDT)</th>
                  <th className="right">Status</th>
                  <th className="right">Date</th>
                </tr>
              </thead>
              <tbody id="walletTxBody">
                {txs.length ? (
                  txs.map((tx) => <TxRow key={tx.id} tx={tx} />)
                ) : (
                  <tr>
                    <td colSpan="4">
                      <div className="empty">
                        {guest
                          ? "Sign in to see wallet activity."
                          : "No wallet activity yet. Add money above to get started."}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
