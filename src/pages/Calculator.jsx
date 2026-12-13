import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { money, pct, planDays, planRange, planRangeText, planRate } from "../lib/core.js";
import {
  MAX_DAYS,
  REST_DAYS,
  calculate,
  dateInputValue,
  formatDate,
  parseDateInput,
  toCSV,
  toPayoutCSV
} from "../lib/calc.js";
import { toast } from "../ui/feedback.js";

const PLAN_NAMES = {
  flex: "Flexible",
  starter: "Starter 5%",
  starter7: "Starter 7%",
  growth5: "Growth 5%",
  growth: "Growth 7%"
};

const AMOUNT_PLANS = ["starter", "starter7", "growth5", "growth"];

export default function CalculatorPage() {
  const { config, rate } = useApp();
  const inrRate = Number(rate.rate) > 0 ? Number(rate.rate) : 92.38;
  const resultRef = useRef(null);

  const flexRate = planRate("flex", { config });
  const lockedRate = planRate("locked", { config });
  const starterRate = planRate("starter", { config });
  const starter7Rate = planRate("starter7", { config });
  const growth5Rate = planRate("growth5", { config });
  const growthRate = planRate("growth", { config });
  const lockDays = planDays({ config });
  const lockName = lockDays === 365 ? "1-year lock-in" : `${lockDays}-day lock-in`;

  const [plan, setPlan] = useState("flex");
  const [mode, setMode] = useState("simple");
  const [amount, setAmount] = useState("1082.49");
  const [amountInr, setAmountInr] = useState(() => (1082.49 * inrRate).toFixed(2));
  const [start, setStart] = useState(() => dateInputValue(new Date()));
  const [daysInput, setDaysInput] = useState(String(Math.max(365, lockDays)));
  const [view, setView] = useState("all");

  const locked = plan === "locked";
  const ratePct = locked
    ? lockedRate
    : plan === "starter"
      ? starterRate
      : plan === "starter7"
        ? starter7Rate
        : plan === "growth5"
          ? growth5Rate
          : plan === "growth"
            ? growthRate
            : flexRate;

  const principal = Math.max(0, Number(String(amount).replace(/[^0-9.]/g, "")) || 0);
  const computedDays = (() => {
    let d = Math.max(1, Math.min(MAX_DAYS, Math.floor(Number(daysInput) || 1)));
    if (locked) d = Math.max(lockDays, d);
    return Math.min(MAX_DAYS, d);
  })();

  const result = useMemo(
    () =>
      calculate({
        principal,
        monthlyRatePct: ratePct,
        days: computedDays,
        mode,
        payout: locked ? "monthly" : "daily",
        startDate: start
      }),
    [principal, ratePct, computedDays, mode, locked, start]
  );

  const planTitle = (id) =>
    id === "locked"
      ? lockName
      : AMOUNT_PLANS.includes(id)
        ? `${PLAN_NAMES[id]} · ${planRangeText(id, { config })}`
        : PLAN_NAMES[id];
  const isAmountPlan = (id) => AMOUNT_PLANS.includes(id);
  const dayLabel = `${result.days.toLocaleString("en-IN")} day${result.days === 1 ? "" : "s"}`;

  function setAmountValue(value) {
    setAmount(value);
    const n = Math.max(0, Number(String(value).replace(/[^0-9.]/g, "")) || 0);
    setAmountInr(n > 0 ? (n * inrRate).toFixed(2) : "");
  }

  function onInrChange(value) {
    setAmountInr(value);
    const n = Math.max(0, Number(value) || 0);
    setAmount(
      n > 0
        ? (n / inrRate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : ""
    );
  }

  function choosePlan(next) {
    let nextDays = daysInput;
    if (next === "locked") {
      setMode("simple");
      if ((Number(daysInput) || 1) < lockDays) nextDays = String(lockDays);
    }
    if (isAmountPlan(next)) {
      const range = planRange(next, { config });
      if (principal < range.min) setAmountValue(String(range.min));
      else if (principal > range.max) setAmountValue(String(range.max));
    }
    setPlan(next);
    setDaysInput(nextDays);
  }

  function chooseMode(next) {
    if (locked && next === "compound") {
      toast("The locked plan uses simple interest only.", "warn");
      return;
    }
    setMode(next === "compound" ? "compound" : "simple");
  }

  function chooseDays(value) {
    let next = Math.max(1, Math.min(MAX_DAYS, Math.floor(Number(value) || 1)));
    if (locked) next = Math.max(lockDays, next);
    setDaysInput(String(next));
  }

  function downloadCsv() {
    const monthly = locked && result.payouts.length > 0;
    const csv = monthly ? toPayoutCSV(result) : toCSV(result);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = monthly
      ? `monthly-simple-payout-${result.days}-days.csv`
      : `day-wise-interest-${result.days}-days.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(monthly ? "Monthly payout CSV downloaded." : "Day-wise CSV downloaded.");
  }

  const flexResult = useMemo(
    () =>
      calculate({
        principal: result.principal,
        monthlyRatePct: flexRate,
        days: result.days,
        mode,
        startDate: start
      }),
    [result.principal, result.days, flexRate, mode, start]
  );

  const monthlySimple = principal * (ratePct / 100);
  const annualSimple = ratePct * 12;
  const annualCompound = (Math.pow(1 + ratePct / 100, 12) - 1) * 100;
  const lockDate = (() => {
    const d = parseDateInput(start);
    d.setDate(d.getDate() + lockDays);
    return formatDate(d);
  })();

  const table = (() => {
    if (locked) {
      let payouts = result.payouts;
      if (view === "first30") payouts = payouts.slice(0, 6);
      else if (view === "last30") payouts = payouts.slice(-6);
      return { monthly: true, payouts };
    }
    let rows = result.rows;
    if (view === "first30") rows = rows.slice(0, 30);
    else if (view === "last30") rows = rows.slice(-30);
    else if (view === "monthly") {
      const picks = new Set();
      const bins = Math.min(12, rows.length);
      for (let i = 1; i <= bins; i++) picks.add(Math.max(0, Math.round((i / bins) * rows.length) - 1));
      picks.add(rows.length - 1);
      rows = Array.from(picks).sort((a, b) => a - b).map((i) => rows[i]);
    }
    return { monthly: false, rows };
  })();

  const chartValues = result.chart.map((c) => c.value);
  const chartMax = Math.max(...chartValues, 1);
  const chartMin = Math.min(...chartValues, 0);

  const viewOptions = locked
    ? [
        { value: "all", label: "All months" },
        { value: "first30", label: "First 6 months" },
        { value: "last30", label: "Last 6 months" },
        { value: "monthly", label: "All months" }
      ]
    : [
        { value: "all", label: "All days" },
        { value: "first30", label: "First 30 days" },
        { value: "last30", label: "Last 30 days" },
        { value: "monthly", label: "Monthly summary" }
      ];

  return (
    <main className="calc-page">
      <div className="container">
        <div className="calc-page-head">
          <div>
            <span className="eyebrow">● Proposed terms · simulation</span>
            <h1>Interest calculator</h1>
            <p>
              Compare the six proposed plans: <strong>{pct(flexRate)} monthly flexible</strong>,{" "}
              <strong>Starter (100–500 USDT)</strong> and <strong>Growth (500–1,000 USDT)</strong> at either 5% or 7%,
              and the <strong>{pct(lockedRate)} monthly {lockName}</strong> plan. Every result uses an actual-days /
              365 convention. The no-lock-in plans support simple or monthly-compound interest; the locked plan is
              shown as a <strong>monthly simple payout schedule</strong> and never compounds.
            </p>
          </div>
          <div className="page-actions">
            <Link to="/" className="btn btn-ghost">← Home</Link>
            <Link to="/dashboard" className="btn btn-primary">Open demo dashboard</Link>
          </div>
        </div>

        <div className="notice warn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5"/><path d="M12 17.5h.01"/></svg>
          <div>
            <b>Illustration only — not an offer.</b> The {pct(flexRate)} and {pct(lockedRate)} monthly rates are
            proposed commercial terms, not live deposit products. A real launch needs the required regulatory
            approvals, partner agreements and legal disclosures. Figures are not guaranteed.
          </div>
        </div>

        <div className="calc-layout">
          {/* INPUTS */}
          <div className="calc-panel">
            <form
              id="calcForm"
              className="card"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                if (resultRef.current) resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <div className="card-title">
                <div>
                  <h3>Your projection</h3>
                  <div className="sub">Change any input to recalculate instantly</div>
                </div>
                <span className="badge gold">Day-wise</span>
              </div>

              <div className="field">
                <label>Choose a plan</label>
                <div className="plan-options">
                  {[
                    { id: "flex", rate: flexRate, name: "Flexible", meta: "No lock-in · withdraw anytime" },
                    { id: "starter", rate: starterRate, name: "Starter 5%", meta: `${planRangeText("starter", { config })} · no lock-in` },
                    { id: "starter7", rate: starter7Rate, name: "Starter 7%", meta: `${planRangeText("starter7", { config })} · no lock-in` },
                    { id: "growth5", rate: growth5Rate, name: "Growth 5%", meta: `${planRangeText("growth5", { config })} · no lock-in` },
                    { id: "growth", rate: growthRate, name: "Growth 7%", meta: `${planRangeText("growth", { config })} · no lock-in` },
                    { id: "locked", rate: lockedRate, name: lockName, meta: `${lockDays}-day lock · monthly simple payout` }
                  ].map((option) => (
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
                <p className="help" id="calcPlanHint">
                  Selected rate: <b>{pct(ratePct)}</b> per month ·{" "}
                  <span>
                    {isAmountPlan(plan)
                      ? `accepts ${planRangeText(plan, { config })}`
                      : locked
                        ? `${lockDays}-day lock-in`
                        : "no lock-in"}
                  </span>{" "}
                  · proposed terms only.
                </p>
              </div>

              <div className="field">
                <div className="grid grid-2" style={{ gap: 14 }}>
                  <div>
                    <label htmlFor="calcAmount">Amount (USDT)</label>
                    <div className="input-wrap">
                      <span className="prefix unit">USDT</span>
                      <input
                        id="calcAmount"
                        className="input with-unit"
                        type="text"
                        inputMode="decimal"
                        value={amount}
                        aria-label="Amount in USDT"
                        onChange={(event) => setAmountValue(event.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="calcAmountInr">Amount (INR)</label>
                    <div className="input-wrap">
                      <span className="prefix">₹</span>
                      <input
                        id="calcAmountInr"
                        className="input"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        inputMode="decimal"
                        aria-label="Amount in INR"
                        value={amountInr}
                        onChange={(event) => onInrChange(event.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <p className="help" style={{ marginTop: 8 }}>
                  INR converts at <b>1 USDT = ₹{inrRate.toFixed(2)}</b>.
                </p>
                <div className="amount-pills">
                  {["108.25", "541.24", "1082.49", "5412.43"].map((value) => (
                    <button
                      key={value}
                      className={`pill${Number(amount.replace(/,/g, "")) === Number(value) ? " active" : ""}`}
                      type="button"
                      onClick={() => setAmountValue(value)}
                    >
                      {Number(value).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="calcStart">Start date</label>
                <input
                  id="calcStart"
                  className="input"
                  type="date"
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                />
                <p className="help">Day 1 is the day after the start date. Interest starts accruing from then.</p>
              </div>

              <div className="field">
                <div className="range-row">
                  <label htmlFor="calcDays">Duration</label>
                  <output id="calcDaysOut">{dayLabel}</output>
                </div>
                <div className="calc-days">
                  <input
                    id="calcDays"
                    className="input"
                    type="number"
                    min={locked ? lockDays : 1}
                    max="3650"
                    step="1"
                    value={daysInput}
                    aria-label="Duration in days"
                    onChange={(event) => setDaysInput(event.target.value)}
                  />
                  <input
                    id="calcDaysRange"
                    className="range"
                    type="range"
                    min={locked ? lockDays : 1}
                    max="3650"
                    step="1"
                    value={Math.min(3650, computedDays)}
                    aria-label="Duration slider"
                    onChange={(event) => setDaysInput(event.target.value)}
                  />
                </div>
                <div className="calc-quick-row">
                  {[30, 90, 180, 365, 730].map((value) => (
                    <button
                      key={value}
                      className={`pill${computedDays === Math.max(locked ? lockDays : 1, value) ? " active" : ""}`}
                      type="button"
                      onClick={() => chooseDays(value)}
                    >
                      {value === 365 ? "1 year" : value === 730 ? "2 years" : `${value} days`}
                    </button>
                  ))}
                </div>
                {locked ? (
                  <div className="calc-lock-note" id="calcLockNote">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
                    <span>
                      Locked plan: principal cannot be withdrawn before <b id="calcLockDate">{lockDate}</b>. Duration is
                      forced to at least <b id="calcLockDaysOut">{lockDays}</b> days.
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="field">
                <label>Interest treatment</label>
                <div className="segmented">
                  <button
                    className={!locked && mode === "simple" ? "active" : ""}
                    type="button"
                    aria-pressed={!locked && mode === "simple" ? "true" : "false"}
                    onClick={() => chooseMode("simple")}
                  >
                    Simple
                  </button>
                  <button
                    className={!locked && mode === "compound" ? "active" : ""}
                    type="button"
                    disabled={locked}
                    aria-disabled={locked ? "true" : "false"}
                    aria-pressed={!locked && mode === "compound" ? "true" : "false"}
                    onClick={() => chooseMode("compound")}
                  >
                    Compound monthly
                  </button>
                </div>
                <p className="help" id="calcModeHelp">
                  {locked
                    ? `The locked plan pays ${pct(ratePct)} of principal every month as a simple payout. Paid-out interest is never added back, so it does not compound.`
                    : "Simple pays interest out. Compound adds it to the balance at each monthly rest."}
                </p>
              </div>

              <button className="btn btn-primary btn-block" type="submit">
                Calculate day-wise interest
              </button>
              <p className="help center" style={{ marginTop: 10 }}>No data leaves this browser.</p>
            </form>
          </div>

          {/* RESULTS */}
          <div ref={resultRef}>
            <div id="calcResult">
              <div className="calc-output-grid">
                <div className="calc-output-card primary">
                  <div className="k">Maturity value</div>
                  <div className="v" id="calcMaturity">{money(result.maturityValue)}</div>
                  <div className="s">
                    <span>{dayLabel}</span> · <span>{planTitle(plan)} · {pct(ratePct)} p.m.</span>
                  </div>
                </div>
                <div className="calc-output-card">
                  <div className="k">Total interest</div>
                  <div className="v" id="calcInterest">{money(result.totalInterest)}</div>
                  <div className="s">
                    Effective return: <b>{pct(result.effectiveReturnPct)}</b>
                  </div>
                </div>
                <div className="calc-output-card">
                  <div className="k">{locked ? "Monthly payout" : "Day 1 interest"}</div>
                  <div className="v" id="calcDaily">
                    {money(locked ? result.monthlyPayout : result.firstDayInterest)}
                  </div>
                  <div className="s">
                    <span>
                      {locked
                        ? `${pct(ratePct)} of principal · paid monthly`
                        : `${(result.dailyRate * 100).toFixed(4)}% per day`}
                    </span>
                  </div>
                </div>
                <div className="calc-output-card">
                  <div className="k">Maturity date</div>
                  <div className="v" id="calcMaturityDate">{formatDate(result.maturityDate)}</div>
                  <div className="s">
                    <span>{locked ? "Simple · monthly payout" : mode === "compound" ? "Monthly compounding" : "Simple interest"}</span>
                  </div>
                </div>
              </div>

              <div className="card calc-chart-card">
                <div className="card-title">
                  <div>
                    <h3>Value over time</h3>
                    <div className="sub">
                      {locked
                        ? "Principal plus interest paid, sampled across the term"
                        : "12 equal snapshots across the selected duration"}
                    </div>
                  </div>
                  <span className="badge gold">Est.</span>
                </div>
                <div className="calc-chart" id="calcChart">
                  {result.chart.map((point, index) => {
                    const height = Math.max(8, Math.round(((point.value - chartMin) / (chartMax - chartMin || 1)) * 92) + 8);
                    const pointDate = point.date
                      ? formatDate(point.date)
                      : formatDate(new Date(parseDateInput(start).getTime() + point.day * 86400000));
                    return (
                      <div className="bar-col" title={`${pointDate} · ${money(point.value)}`} key={index}>
                        <div className="bar" style={{ height: `${height}%` }}></div>
                        <span>{point.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {locked ? (
                <div className="compare-band" id="calcCompare">
                  <h3>What the {lockName} adds</h3>
                  <p>Same amount and duration, comparing the proposed flexible and locked rates.</p>
                  <div className="compare-grid">
                    <div>Flexible at <b>{pct(flexRate)}</b><b>{money(flexResult.maturityValue)}</b></div>
                    <div>Locked at <b>{pct(lockedRate)}</b><b>{money(result.maturityValue)}</b></div>
                    <div className="win">Extra maturity value<b>{money(result.maturityValue - flexResult.maturityValue)}</b></div>
                  </div>
                  <div className="compare-grid" style={{ marginTop: 12 }}>
                    <div>Flexible interest<b>{money(flexResult.totalInterest)}</b></div>
                    <div>Locked interest<b>{money(result.totalInterest)}</b></div>
                    <div>Trade-off<b>{lockDays === 365 ? "1-year lock" : `${lockDays}-day lock`}</b></div>
                  </div>
                </div>
              ) : null}

              <div className="card calc-history">
                <div className="calc-toolbar">
                  <div>
                    <h3 style={{ marginBottom: 2 }} id="calcTableTitle">
                      {locked ? "Monthly payout schedule" : "Day-wise schedule"}
                    </h3>
                    <div className="sub muted" id="calcTableCount">
                      {table.monthly
                        ? `${table.payouts.length} of ${result.payouts.length} monthly payout${result.payouts.length === 1 ? "" : "s"} shown · ${result.days} days`
                        : `${table.rows.length.toLocaleString("en-IN")} of ${result.rows.length.toLocaleString("en-IN")} days shown`}
                    </div>
                  </div>
                  <div className="page-actions" style={{ alignItems: "center" }}>
                    <select
                      className="select"
                      id="calcViewMode"
                      aria-label="Schedule view"
                      value={view}
                      onChange={(event) => setView(event.target.value)}
                    >
                      {viewOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                    <button className="btn btn-ghost btn-sm" type="button" id="calcDownload" onClick={downloadCsv}>
                      Download CSV
                    </button>
                  </div>
                </div>

                <div className="calc-table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{locked ? "Month" : "Day"}</th>
                        <th>{locked ? "Payout date" : "Date"}</th>
                        <th className="right">{locked ? "Opening principal (USDT)" : "Opening value (USDT)"}</th>
                        <th className="right">{locked ? "Interest paid (USDT)" : "Daily interest (USDT)"}</th>
                        <th className="right">{locked ? "Cumulative paid (USDT)" : "Cumulative interest (USDT)"}</th>
                        <th className="right">{locked ? "Closing principal (USDT)" : "Closing value (USDT)"}</th>
                        <th className="right">{locked ? "Status" : "Capitalised (USDT)"}</th>
                      </tr>
                    </thead>
                    <tbody id="calcTableBody">
                      {table.monthly
                        ? table.payouts.map((p) => (
                            <tr key={p.month} className={p.partial ? "is-rest" : ""}>
                              <td className="mono">{p.month}</td>
                              <td className="nowrap">{formatDate(p.payoutDate)}</td>
                              <td className="right mono">{money(p.openingPrincipal, { unit: false })}</td>
                              <td className="right mono amount-pos">{money(p.interest, { unit: false })}</td>
                              <td className="right mono">{money(p.cumulativeInterest, { unit: false })}</td>
                              <td className="right mono"><b>{money(p.closingPrincipal, { unit: false })}</b></td>
                              <td className="right">
                                {p.partial ? (
                                  <span className="badge gold">Partial</span>
                                ) : (
                                  <span className="badge completed">Paid out</span>
                                )}
                              </td>
                            </tr>
                          ))
                        : table.rows.map((r) => (
                            <tr key={r.day} className={r.capitalised > 0.004 ? "is-rest" : ""}>
                              <td className="mono">{r.day}</td>
                              <td className="nowrap">{formatDate(r.date)}</td>
                              <td className="right mono">{money(r.openingValue, { unit: false })}</td>
                              <td className="right mono amount-pos">{money(r.dayInterest, { unit: false })}</td>
                              <td className="right mono">{money(r.totalInterest, { unit: false })}</td>
                              <td className="right mono"><b>{money(r.closingValue, { unit: false })}</b></td>
                              <td className="right">
                                {r.capitalised > 0.004 ? (
                                  <span className="badge completed">+{money(r.capitalised, { unit: false })}</span>
                                ) : (
                                  <span className="muted tiny">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                </div>
                <p className="help" style={{ marginTop: 12 }} id="calcTableHelp">
                  {locked
                    ? `Each row is one monthly payout. ${pct(ratePct)} of the original principal is paid out; the closing principal stays at ${money(principal)} because paid-out interest is never added back. A final “Partial” row appears only when the term is not a whole number of months.`
                    : `“Capitalised” is the interest added to the earning balance at a monthly rest. In simple mode it is always zero, and the “closing value” column stays at principal because the interest is treated as paid out. The maturity card adds that paid-out interest.`}
                </p>
              </div>

              <div className="card calc-method">
                <div className="card-title">
                  <div>
                    <h3>How this is calculated</h3>
                    <div className="sub">Transparent assumptions, no hidden rounding</div>
                  </div>
                </div>
                <div className="summary">
                  <div className="row"><span>Amount</span><b id="calcPrincipalOut">{money(result.principal)}</b></div>
                  <div className="row"><span>Selected plan</span><b id="calcPlanOut2">{planTitle(plan)} · {pct(ratePct)} p.m.</b></div>
                  <div className="row"><span>Day-count convention</span><b>Actual days ÷ 365</b></div>
                  <div className="row"><span>Monthly rest</span><b id="calcRestOut">{locked ? "Same date each month" : "365 ÷ 12 = 30.4167 days"}</b></div>
                  <div className="row"><span>Interest treatment</span><b id="calcTreatmentOut">{locked ? "Simple · monthly payout" : mode === "compound" ? "Monthly compound" : "Simple · paid out"}</b></div>
                  <div className="row">
                    <span id="calcMonthlySimpleLabel">
                      {locked ? "Monthly payout" : mode === "compound" ? "Monthly rest amount" : "Monthly interest equivalent"}
                    </span>
                    <b id="calcMonthlySimple">{money(locked ? result.monthlyPayout : monthlySimple)}</b>
                  </div>
                  <div className="row">
                    <span>Payouts in term</span>
                    <b id="calcPayoutCount">
                      {locked
                        ? `${result.payouts.length} payout${result.payouts.length === 1 ? "" : "s"}`
                        : mode === "compound"
                          ? `${Math.floor(result.days / REST_DAYS)} monthly rests`
                          : `${result.days} daily credits`}
                    </b>
                  </div>
                </div>
                <div className="formula" id="calcFormula">
                  {locked
                    ? `Monthly payout = ${money(principal)} × ${pct(ratePct)} = ${money(result.monthlyPayout)}. Paid ${result.payouts.length} time${result.payouts.length === 1 ? "" : "s"} over ${dayLabel}; principal is not reinvested.`
                    : mode === "compound"
                      ? `Daily = balance × ${pct(ratePct)} × 12 ÷ 365. Interest is capitalised at each monthly rest (365 ÷ 12 days).`
                      : `Daily = ${money(principal)} × ${pct(ratePct)} × 12 ÷ 365. Interest is paid out, not added to principal.`}
                </div>
                <p className="help" id="calcMethodNote">
                  {locked
                    ? `The locked plan pays ${pct(ratePct)} of the original principal every month as simple interest. Over ${dayLabel} that is ${result.payouts.length} payout${result.payouts.length === 1 ? "" : "s"} totalling ${money(result.totalInterest)} (${pct(result.effectiveReturnPct)} simple). Interest is paid out and never added to principal, so the balance does not compound. These are illustrations, not promised outcomes.`
                    : `The monthly rate is annualised as monthly rate × 12 under the actual/365 convention. At ${pct(ratePct)} per month, 365 days of simple interest is ${pct(annualSimple)} of principal; monthly reinvestment gives approximately ${pct(annualCompound)}. These are illustrations, not promised outcomes.`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
