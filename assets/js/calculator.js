/* ============================================================
   New Fintech Brand — day-wise interest calculator
   Pure calculation helpers + calculator page controller.
   Day-count convention: actual days / 365.
   ============================================================ */
(function (global) {
  "use strict";

  const DAYS_PER_YEAR = 365;
  const MONTHS_PER_YEAR = 12;
  const MAX_DAYS = 3650;
  const REST_DAYS = DAYS_PER_YEAR / MONTHS_PER_YEAR; // 30.4167 days per monthly rest
  const EPS = 1e-9;

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function parseDateInput(value) {
    if (!value) {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    const parts = String(value).split("-").map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function dateInputValue(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + Number(days || 0));
    return d;
  }

  function addMonths(date, months) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + Number(months || 0));
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
    return d;
  }

  function formatDate(date) {
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }).format(date);
  }

  /**
   * Calculate a day-by-day schedule.
   *
   * @param {object} input
   * @param {number} input.principal          Initial amount
   * @param {number} input.monthlyRatePct     Monthly rate, e.g. 5 or 7
   * @param {number} input.days               Number of calendar days
   * @param {"simple"|"compound"} input.mode  simple = paid out, compound = monthly reinvestment
   * @param {Date|string} input.startDate     First day (defaults to today)
   */
  function calculate(input) {
    const principal = Math.max(0, Number(input && input.principal) || 0);
    const monthlyRatePct = Math.max(0, Number(input && input.monthlyRatePct) || 0);
    const days = Math.max(1, Math.min(MAX_DAYS, Math.floor(Number(input && input.days) || 1)));
    const mode = input && input.mode === "compound" ? "compound" : "simple";
    const payoutMonthly = mode === "simple" && !!(input && input.payout === "monthly");
    const startDate = input && input.startDate
      ? (input.startDate instanceof Date ? input.startDate : parseDateInput(input.startDate))
      : parseDateInput("");

    const monthlyRate = monthlyRatePct / 100;
    const dailyRate = (monthlyRate * MONTHS_PER_YEAR) / DAYS_PER_YEAR;
    const firstDayDate = addDays(startDate, 1);
    const maturityDate = addDays(startDate, days);

    if (principal <= 0) {
      return {
        principal,
        days,
        monthlyRatePct,
        dailyRate,
        mode,
        startDate,
        maturityDate,
        rows: [],
        payouts: [],
        payoutMonthly,
        payoutTotal: 0,
        monthlyPayout: 0,
        totalInterest: 0,
        maturityValue: 0,
        effectiveReturnPct: 0,
        firstDayInterest: 0,
        restDays: REST_DAYS,
        chart: []
      };
    }

    const rows = [];
    const payouts = [];
    let capital = principal;      // interest that has been capitalised
    let pending = 0;              // interest earned in the current monthly rest
    let period = 0;               // completed monthly rests
    let periodStart = 0;          // elapsed days at the start of the current payout period
    let totalInterest = 0;
    let payoutTotal = 0;

    for (let day = 1; day <= days; day++) {
      const dayStart = day - 1;
      const openingValue = mode === "simple" ? principal : capital + pending;
      const capBefore = capital;
      let dayInterest = 0;
      let dayPayout = 0;

      if (mode === "simple" && !payoutMonthly) {
        // Interest is paid out; the earning base never changes.
        dayInterest = principal * dailyRate;
        dayPayout = dayInterest;
      } else {
        // Split a calendar day if a monthly rest boundary falls inside it.
        // This keeps each rest period at exactly the advertised monthly rate.
        let remaining = 1;
        let guard = 0;
        while (remaining > EPS && guard < 20) {
          guard++;
          const elapsed = dayStart + (1 - remaining);
          const boundary = (period + 1) * REST_DAYS;
          const available = Math.max(0, boundary - elapsed);
          const segment = Math.min(remaining, available);

          if (segment > EPS) {
            const segmentInterest = (mode === "simple" ? principal : capital) * dailyRate * segment;
            dayInterest += segmentInterest;
            pending += segmentInterest;
            remaining -= segment;
          }

          if (elapsed + segment >= boundary - EPS) {
            if (payoutMonthly) {
              const interest = round2(pending);
              if (interest > 0) {
                payoutTotal = round2(payoutTotal + interest);
                dayPayout = round2(dayPayout + interest);
                payouts.push({
                  month: payouts.length + 1,
                  fromDate: addDays(startDate, Math.floor(periodStart) + 1),
                  toDate: addDays(startDate, day),
                  payoutDate: addDays(startDate, day),
                  days: round2(Math.max(0, boundary - periodStart)),
                  openingPrincipal: principal,
                  interest,
                  cumulativeInterest: payoutTotal,
                  closingPrincipal: principal,
                  partial: false
                });
                periodStart = boundary;
              }
            } else {
              capital += pending;
            }
            pending = 0;
            period += 1;
          } else if (segment <= EPS) {
            // Safety valve for floating-point edge cases.
            break;
          }
        }

        if (payoutMonthly && day === days && pending > EPS) {
          const interest = round2(pending);
          if (interest > 0) {
            payoutTotal = round2(payoutTotal + interest);
            dayPayout = round2(dayPayout + interest);
            payouts.push({
              month: payouts.length + 1,
              fromDate: addDays(startDate, Math.floor(periodStart) + 1),
              toDate: addDays(startDate, day),
              payoutDate: addDays(startDate, day),
              days: round2(Math.max(0, days - periodStart)),
              openingPrincipal: principal,
              interest,
              cumulativeInterest: payoutTotal,
              closingPrincipal: principal,
              partial: true
            });
            periodStart = days;
          }
          pending = 0;
        }
      }

      totalInterest += dayInterest;
      const closingValue = mode === "simple" ? principal : capital + pending;
      const capitalised = mode === "compound" ? Math.max(0, capital - capBefore) : 0;

      rows.push({
        day,
        date: addDays(startDate, day),
        openingValue,
        dayInterest,
        totalInterest,
        closingValue,
        capitalised,
        paidOut: dayPayout,
        cumulativePaid: payoutTotal,
        monthlyRatePct,
        dailyRate
      });
    }

    const lastRow = rows[rows.length - 1];
    const roundedTotalInterest = payoutMonthly ? payoutTotal : round2(totalInterest);
    const maturityValue = mode === "simple" ? principal + roundedTotalInterest : lastRow.closingValue;

    // Locked-plan payouts are presented on calendar-month anniversaries so the
    // "7% every month" schedule reads naturally. The amounts still follow the
    // actual/365 monthly rests used by the day-wise engine.
    if (payoutMonthly) {
      let fullIndex = 0;
      payouts.forEach((p) => {
        if (p.partial) {
          p.payoutDate = maturityDate;
          p.toDate = maturityDate;
          p.fromDate = addMonths(startDate, fullIndex);
          p.days = round2(Math.max(0, (maturityDate - p.fromDate) / 86400000));
        } else {
          fullIndex += 1;
          const from = addMonths(startDate, fullIndex - 1);
          let to = addMonths(startDate, fullIndex);
          if (to > maturityDate) to = maturityDate;
          p.fromDate = from;
          p.toDate = to;
          p.payoutDate = to;
          p.days = round2(Math.max(0, (to - from) / 86400000));
        }
      });
    }

    const roundedMaturityValue = round2(maturityValue);
    const roundedEffectiveReturn = round2((roundedTotalInterest / principal) * 100);

    // 12 snapshots for a lightweight chart. Uses the closing value on each bin's last day.
    const chart = [];
    if (payoutMonthly && payouts.length) {
      const bins = Math.min(12, payouts.length);
      for (let i = 1; i <= bins; i++) {
        const idx = Math.max(0, Math.round((i / bins) * payouts.length) - 1);
        const p = payouts[idx];
        chart.push({
          label: new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(p.payoutDate),
          day: Math.round((p.payoutDate - startDate) / 86400000),
          date: p.payoutDate,
          value: principal + p.cumulativeInterest,
          interest: p.cumulativeInterest
        });
      }
    } else {
      const bins = Math.min(12, days);
      for (let i = 1; i <= bins; i++) {
        const day = Math.max(1, Math.round((i / bins) * days));
        const row = rows[day - 1];
        chart.push({
          label: new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(row.date),
          day,
          date: row.date,
          value: mode === "simple" ? row.closingValue + row.totalInterest : row.closingValue,
          interest: row.totalInterest
        });
      }
    }

    return {
      principal,
      days,
      monthlyRatePct,
      dailyRate,
      mode,
      startDate,
      maturityDate,
      rows,
      payouts,
      payoutMonthly,
      payoutTotal,
      monthlyPayout: round2(principal * monthlyRate),
      totalInterest: roundedTotalInterest,
      maturityValue: roundedMaturityValue,
      effectiveReturnPct: roundedEffectiveReturn,
      firstDayInterest: rows[0] ? rows[0].dayInterest : 0,
      restDays: REST_DAYS,
      chart
    };
  }

  function toCSV(result) {
    const header = [
      "Day",
      "Date",
      "Opening value (USDT)",
      "Daily interest (USDT)",
      "Cumulative interest (USDT)",
      "Closing value (USDT)",
      "Interest capitalised (USDT)"
    ];
    const lines = result.rows.map((r) => [
      r.day,
      dateInputValue(r.date),
      round2(r.openingValue).toFixed(2),
      round2(r.dayInterest).toFixed(2),
      round2(r.totalInterest).toFixed(2),
      round2(r.closingValue).toFixed(2),
      round2(r.capitalised).toFixed(2)
    ].join(","));
    return [header.join(",")].concat(lines).join("\n");
  }

  function toPayoutCSV(result) {
    const header = [
      "Month",
      "Payout date",
      "Opening principal (USDT)",
      "Interest paid (USDT)",
      "Cumulative interest paid (USDT)",
      "Closing principal (USDT)",
      "Status"
    ];
    const lines = (result.payouts || []).map((p) => [
      p.month,
      dateInputValue(p.payoutDate),
      round2(p.openingPrincipal).toFixed(2),
      round2(p.interest).toFixed(2),
      round2(p.cumulativeInterest).toFixed(2),
      round2(p.closingPrincipal).toFixed(2),
      p.partial ? "Partial period" : "Paid out"
    ].join(","));
    return [header.join(",")].concat(lines).join("\n");
  }

  const api = {
    DAYS_PER_YEAR,
    MONTHS_PER_YEAR,
    MAX_DAYS,
    REST_DAYS,
    calculate,
    toCSV,
    toPayoutCSV,
    round2,
    parseDateInput,
    dateInputValue,
    addDays,
    formatDate
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (global) {
    global.AC = global.AC || {};
    global.AC.Calc = api;
  }

  /* ============================================================
     Page controller (only runs when the calculator page exists)
     ============================================================ */
  function initPage(AC) {
    const $ = (s, r) => (r || document).querySelector(s);
    const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
    if (!$("#calcForm")) return;

    const cfg = AC.getConfig ? AC.getConfig() : {};
    const flexRate = AC.planRate ? AC.planRate("flex", { config: cfg }) : Number(cfg.monthlyRatePct) || 5;
    const lockedRate = AC.planRate ? AC.planRate("locked", { config: cfg }) : Number(cfg.lockedRatePct) || 7;
    const starterRate = AC.planRate ? AC.planRate("starter", { config: cfg }) : 5;
    const starter7Rate = AC.planRate ? AC.planRate("starter7", { config: cfg }) : 7;
    const growth5Rate = AC.planRate ? AC.planRate("growth5", { config: cfg }) : 5;
    const growthRate = AC.planRate ? AC.planRate("growth", { config: cfg }) : 7;
    const lockDays = AC.planDays ? AC.planDays({ config: cfg }) : Number(cfg.lockPeriodDays) || 365;
    const lockName = lockDays === 365 ? "1-year lock-in" : `${lockDays}-day lock-in`;
    function isAmountPlan(plan) {
      return plan === "starter" || plan === "starter7" || plan === "growth5" || plan === "growth";
    }
    function planRangeFor(plan) {
      if (AC.planRange) return AC.planRange(plan, { config: cfg });
      return plan === "starter" || plan === "starter7" ? { min: 100, max: 500 } : { min: 500, max: 1000 };
    }
    function planDisplay(plan) {
      if (plan === "locked") return lockName;
      if (plan === "starter") return "Starter 5%";
      if (plan === "starter7") return "Starter 7%";
      if (plan === "growth5") return "Growth 5%";
      if (plan === "growth") return "Growth 7%";
      return "Flexible";
    }
    function planTitle(plan) {
      if (isAmountPlan(plan)) {
        const rangeText = AC.planRangeText ? AC.planRangeText(plan, { config: cfg }) : "100–500 USDT";
        return `${planDisplay(plan)} · ${rangeText}`;
      }
      return planDisplay(plan);
    }
    const money = (n, opts) => (
      AC.money
        ? AC.money(n, opts)
        : `${(Number(n) || 0).toFixed(2)}${!opts || opts.unit !== false ? " USDT" : ""}`
    );
    const percent = (n) => `${(Number(n) || 0).toFixed(2).replace(/\.00$/, "")}%`;

    const amountEl = $("#calcAmount");
    const amountInrEl = $("#calcAmountInr");
    const inrRate = Number(AC.inrPerUsdt) > 0 ? Number(AC.inrPerUsdt) : 92.38;
    const startEl = $("#calcStart");
    const daysEl = $("#calcDays");
    const daysRange = $("#calcDaysRange");
    const resultEl = $("#calcResult");
    const tableBody = $("#calcTableBody");
    const tableCount = $("#calcTableCount");
    const viewEl = $("#calcViewMode");
    const compareEl = $("#calcCompare");

    const state = {
      plan: "flex",
      mode: "simple",
      lastResult: null,
      view: "all"
    };

    function currentRate() {
      if (state.plan === "locked") return lockedRate;
      if (state.plan === "starter") return starterRate;
      if (state.plan === "starter7") return starter7Rate;
      if (state.plan === "growth5") return growth5Rate;
      if (state.plan === "growth") return growthRate;
      return flexRate;
    }

    function currentDays() {
      let days = Math.max(1, Math.min(MAX_DAYS, Math.floor(Number(daysEl.value) || 1)));
      if (state.plan === "locked") days = Math.max(lockDays, days);
      return Math.min(MAX_DAYS, days);
    }

    function syncPlanUI() {
      $$("[data-plan]").forEach((el) => {
        const on = el.dataset.plan === state.plan;
        el.classList.toggle("active", on);
        el.setAttribute("aria-pressed", on ? "true" : "false");
      });
      $("#calcRateOut").textContent = percent(currentRate());
      $("#calcPlanOut").textContent = `${planTitle(state.plan)} · ${percent(currentRate())} p.m.`;
      const rangeEl = $("#calcPlanRange");
      if (rangeEl) {
        rangeEl.textContent = isAmountPlan(state.plan)
          ? `accepts ${AC.planRangeText ? AC.planRangeText(state.plan, { config: cfg }) : "100–1,000 USDT"}`
          : state.plan === "locked" ? `${lockDays}-day lock-in` : "no lock-in";
      }
      $("#calcLockNote").classList.toggle("hidden", state.plan !== "locked");
      if (state.plan === "locked") {
        const lockDate = addDays(parseDateInput(startEl.value), lockDays);
        $("#calcLockDate").textContent = formatDate(lockDate);
        daysEl.min = lockDays;
        daysRange.min = lockDays;
      } else {
        daysEl.min = 1;
        daysRange.min = 1;
      }
    }

    function syncModeUI() {
      const locked = state.plan === "locked";
      $$("[data-mode]").forEach((el) => {
        const compound = el.dataset.mode === "compound";
        const disabled = locked && compound;
        const on = el.dataset.mode === state.mode;
        el.disabled = disabled;
        el.classList.toggle("active", on);
        el.setAttribute("aria-pressed", on ? "true" : "false");
        el.setAttribute("aria-disabled", disabled ? "true" : "false");
      });
      const help = $("#calcModeHelp");
      if (help) {
        help.textContent = locked
          ? `The locked plan pays ${percent(currentRate())} of principal every month as a simple payout. Paid-out interest is never added back, so it does not compound.`
          : "Simple pays interest out. Compound adds it to the balance at each monthly rest.";
      }
      $("#calcModeOut").textContent = state.mode === "compound" ? "Monthly compounding" : "Simple interest";
    }

    function compute() {
      const locked = state.plan === "locked";
      const amount = Math.max(0, Number(String(amountEl.value).replace(/[^0-9.]/g, "")) || 0);
      if (amountInrEl && document.activeElement !== amountInrEl) {
        amountInrEl.value = amount > 0 ? (amount * inrRate).toFixed(2) : "";
      }
      const days = currentDays();
      daysEl.value = days;
      daysRange.value = Math.min(Number(daysRange.max) || 3650, days);

      const result = calculate({
        principal: amount,
        monthlyRatePct: currentRate(),
        days,
        mode: state.mode,
        payout: locked ? "monthly" : "daily",
        startDate: startEl.value
      });
      state.lastResult = result;

      $("#calcMaturity").textContent = money(result.maturityValue);
      $("#calcInterest").textContent = money(result.totalInterest);
      $("#calcReturnPct").textContent = percent(result.effectiveReturnPct);
      $("#calcPerPeriodLabel").textContent = locked ? "Monthly payout" : "Day 1 interest";
      $("#calcDaily").textContent = money(locked ? result.monthlyPayout : result.firstDayInterest);
      $("#calcPrincipalOut").textContent = money(result.principal);
      $("#calcMaturityDate").textContent = formatDate(result.maturityDate);
      const dayLabel = `${result.days.toLocaleString("en-IN")} day${result.days === 1 ? "" : "s"}`;
      $("#calcDaysOut").textContent = dayLabel;
      $("#calcDaysOut2").textContent = dayLabel;
      $("#calcPlanOut2").textContent = `${planTitle(state.plan)} · ${percent(currentRate())} p.m.`;
      $("#calcDailyRate").textContent = locked
        ? `${percent(currentRate())} of principal · paid monthly`
        : `${(result.dailyRate * 100).toFixed(4)}% per day`;
      $("#calcModeOut").textContent = locked
        ? "Simple · monthly payout"
        : (state.mode === "compound" ? "Monthly compounding" : "Simple interest");
      if (viewEl && viewEl.options.length >= 4) {
        viewEl.options[0].textContent = locked ? "All months" : "All days";
        viewEl.options[1].textContent = locked ? "First 6 months" : "First 30 days";
        viewEl.options[2].textContent = locked ? "Last 6 months" : "Last 30 days";
        viewEl.options[3].textContent = locked ? "All months" : "Monthly summary";
      }
      resultEl.classList.remove("hidden");

      const labels = locked
        ? {
            title: "Monthly payout schedule",
            day: "Month",
            date: "Payout date",
            opening: "Opening principal (USDT)",
            interest: "Interest paid (USDT)",
            cumulative: "Cumulative paid (USDT)",
            closing: "Closing principal (USDT)",
            capitalised: "Status"
          }
        : {
            title: "Day-wise schedule",
            day: "Day",
            date: "Date",
            opening: "Opening value (USDT)",
            interest: "Daily interest (USDT)",
            cumulative: "Cumulative interest (USDT)",
            closing: "Closing value (USDT)",
            capitalised: "Capitalised (USDT)"
          };
      const titleEl = $("#calcTableTitle");
      if (titleEl) titleEl.textContent = labels.title;
      const colDay = $("#calcColDay");
      if (colDay) colDay.textContent = labels.day;
      const colDate = $("#calcColDate");
      if (colDate) colDate.textContent = labels.date;
      const colOpening = $("#calcColOpening");
      if (colOpening) colOpening.textContent = labels.opening;
      const colInterest = $("#calcColInterest");
      if (colInterest) colInterest.textContent = labels.interest;
      const colCumulative = $("#calcColCumulative");
      if (colCumulative) colCumulative.textContent = labels.cumulative;
      const colClosing = $("#calcColClosing");
      if (colClosing) colClosing.textContent = labels.closing;
      const colCapitalised = $("#calcColCapitalised");
      if (colCapitalised) colCapitalised.textContent = labels.capitalised;
      const tableHelp = $("#calcTableHelp");
      if (tableHelp) {
        tableHelp.textContent = locked
          ? `Each row is one monthly payout. ${percent(currentRate())} of the original principal is paid out; the closing principal stays at ${money(amount)} because paid-out interest is never added back. A final “Partial” row appears only when the term is not a whole number of months.`
          : `“Capitalised” is the interest added to the earning balance at a monthly rest. In simple mode it is always zero, and the “closing value” column stays at principal because the interest is treated as paid out. The maturity card adds that paid-out interest.`;
      }
      const chartSub = $("#calcChartSub");
      if (chartSub) {
        chartSub.textContent = locked
          ? "Principal plus interest paid, sampled across the term"
          : "12 equal snapshots across the selected duration";
      }

      renderTable(result);
      renderChart(result);
      renderComparison(result);

      const monthlySimple = amount * (currentRate() / 100);
      const annualSimple = currentRate() * 12;
      const annualCompound = (Math.pow(1 + currentRate() / 100, 12) - 1) * 100;
      const treatment = $("#calcTreatmentOut");
      if (treatment) treatment.textContent = locked ? "Simple · monthly payout" : (state.mode === "compound" ? "Monthly compound" : "Simple · paid out");
      const restOut = $("#calcRestOut");
      if (restOut) restOut.textContent = locked ? "Same date each month" : "365 ÷ 12 = 30.4167 days";
      const monthlyLabel = $("#calcMonthlySimpleLabel");
      if (monthlyLabel) monthlyLabel.textContent = locked ? "Monthly payout" : (state.mode === "compound" ? "Monthly rest amount" : "Monthly interest equivalent");
      $("#calcMonthlySimple").textContent = money(locked ? result.monthlyPayout : monthlySimple);
      const payoutCount = $("#calcPayoutCount");
      if (payoutCount) {
        payoutCount.textContent = locked
          ? `${result.payouts.length} payout${result.payouts.length === 1 ? "" : "s"}`
          : (state.mode === "compound" ? `${Math.floor(result.days / REST_DAYS)} monthly rests` : `${result.days} daily credits`);
      }

      $("#calcFormula").textContent = locked
        ? `Monthly payout = ${money(amount)} × ${percent(currentRate())} = ${money(result.monthlyPayout)}. Paid ${result.payouts.length} time${result.payouts.length === 1 ? "" : "s"} over ${dayLabel}; principal is not reinvested.`
        : state.mode === "compound"
          ? `Daily = balance × ${percent(currentRate())} × 12 ÷ 365. Interest is capitalised at each monthly rest (365 ÷ 12 days).`
          : `Daily = ${money(amount)} × ${percent(currentRate())} × 12 ÷ 365. Interest is paid out, not added to principal.`;
      $("#calcMethodNote").textContent = locked
        ? `The locked plan pays ${percent(currentRate())} of the original principal every month as simple interest. ` +
          `Over ${dayLabel} that is ${result.payouts.length} payout${result.payouts.length === 1 ? "" : "s"} totalling ${money(result.totalInterest)} ` +
          `(${percent(result.effectiveReturnPct)} simple). Interest is paid out and never added to principal, so the balance does not compound. ` +
          `These are illustrations, not promised outcomes.`
        : `The monthly rate is annualised as monthly rate × 12 under the actual/365 convention. ` +
          `At ${percent(currentRate())} per month, 365 days of simple interest is ${percent(annualSimple)} of principal; ` +
          `monthly reinvestment gives approximately ${percent(annualCompound)}. These are illustrations, not promised outcomes.`;
    }

    function renderTable(result) {
      const monthly = state.plan === "locked" && result.payouts && result.payouts.length > 0;
      if (monthly) {
        let payouts = result.payouts;
        if (state.view === "first30") payouts = payouts.slice(0, 6);
        else if (state.view === "last30") payouts = payouts.slice(-6);
        tableBody.innerHTML = payouts.map((p) => {
          const status = p.partial
            ? `<span class="badge gold">Partial</span>`
            : `<span class="badge completed">Paid out</span>`;
          return `<tr${p.partial ? ' class="is-rest"' : ""}>
            <td class="mono">${p.month}</td>
            <td class="nowrap">${formatDate(p.payoutDate)}</td>
            <td class="right mono">${money(p.openingPrincipal, { unit: false })}</td>
            <td class="right mono amount-pos">${money(p.interest, { unit: false })}</td>
            <td class="right mono">${money(p.cumulativeInterest, { unit: false })}</td>
            <td class="right mono"><b>${money(p.closingPrincipal, { unit: false })}</b></td>
            <td class="right">${status}</td>
          </tr>`;
        }).join("");
        tableCount.textContent = `${payouts.length} of ${result.payouts.length} monthly payout${result.payouts.length === 1 ? "" : "s"} shown · ${result.days} days`;
        return;
      }

      let rows = result.rows;
      if (state.view === "first30") rows = rows.slice(0, 30);
      else if (state.view === "last30") rows = rows.slice(-30);
      else if (state.view === "monthly") {
        const picks = new Set();
        const bins = Math.min(12, rows.length);
        for (let i = 1; i <= bins; i++) picks.add(Math.max(0, Math.round((i / bins) * rows.length) - 1));
        picks.add(rows.length - 1);
        rows = Array.from(picks).sort((a, b) => a - b).map((i) => rows[i]);
      }

      tableBody.innerHTML = rows.map((r) => {
        const cap = r.capitalised > 0.004
          ? `<span class="badge completed">+${money(r.capitalised, { unit: false })}</span>`
          : `<span class="muted tiny">—</span>`;
        return `<tr${r.capitalised > 0.004 ? ' class="is-rest"' : ""}>
          <td class="mono">${r.day}</td>
          <td class="nowrap">${formatDate(r.date)}</td>
          <td class="right mono">${money(r.openingValue, { unit: false })}</td>
          <td class="right mono amount-pos">${money(r.dayInterest, { unit: false })}</td>
          <td class="right mono">${money(r.totalInterest, { unit: false })}</td>
          <td class="right mono"><b>${money(r.closingValue, { unit: false })}</b></td>
          <td class="right">${cap}</td>
        </tr>`;
      }).join("");

      tableCount.textContent = `${rows.length.toLocaleString("en-IN")} of ${result.rows.length.toLocaleString("en-IN")} days shown`;
    }

    function renderChart(result) {
      const mount = $("#calcChart");
      if (!mount) return;
      const values = result.chart.map((c) => c.value);
      const max = Math.max(...values, 1);
      const min = Math.min(...values, 0);
      mount.innerHTML = result.chart.map((c) => {
        const height = Math.max(8, Math.round(((c.value - min) / (max - min || 1)) * 92) + 8);
        const pointDate = c.date ? formatDate(c.date) : formatDate(addDays(result.startDate, c.day));
        return `<div class="bar-col" title="${pointDate} · ${money(c.value)}">
          <div class="bar" style="height:${height}%"></div>
          <span>${c.label}</span>
        </div>`;
      }).join("");
    }

    function renderComparison(result) {
      if (!compareEl) return;
      if (state.plan !== "locked") {
        compareEl.classList.add("hidden");
        return;
      }
      compareEl.classList.remove("hidden");
      const flex = calculate({
        principal: result.principal,
        monthlyRatePct: flexRate,
        days: result.days,
        mode: state.mode,
        startDate: startEl.value
      });
      const diff = result.maturityValue - flex.maturityValue;
      $("#cmpFlexValue").textContent = money(flex.maturityValue);
      $("#cmpLockedValue").textContent = money(result.maturityValue);
      $("#cmpDifference").textContent = money(diff);
      $("#cmpFlexInterest").textContent = money(flex.totalInterest);
      $("#cmpLockedInterest").textContent = money(result.totalInterest);
      $("#cmpFlexRate").textContent = percent(flexRate);
      $("#cmpLockedRate").textContent = percent(lockedRate);
    }

    function setPlan(plan) {
      state.plan = AC.normalizePlan ? AC.normalizePlan(plan) : (["flex", "starter", "starter7", "growth5", "growth", "locked"].indexOf(plan) >= 0 ? plan : "flex");
      if (state.plan === "locked") {
        state.mode = "simple";
        if (Number(daysEl.value) < lockDays) {
          daysEl.value = lockDays;
          daysRange.value = lockDays;
        }
      }
      if (isAmountPlan(state.plan)) {
        const range = planRangeFor(state.plan);
        const n = Math.max(0, Number(String(amountEl.value).replace(/[^0-9.]/g, "")) || 0);
        if (n < range.min) amountEl.value = String(range.min);
        else if (n > range.max) amountEl.value = String(range.max);
      }
      syncPlanUI();
      syncModeUI();
      compute();
    }

    function setMode(mode) {
      if (state.plan === "locked" && mode === "compound") {
        AC.toast("The locked plan uses simple interest only.", "warn");
        return;
      }
      state.mode = mode === "compound" ? "compound" : "simple";
      syncModeUI();
      compute();
    }

    /* ---------- events ---------- */
    $("#calcForm").addEventListener("submit", (e) => {
      e.preventDefault();
      compute();
      $("#calcResult").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $$("[data-plan]").forEach((el) => el.addEventListener("click", () => setPlan(el.dataset.plan)));
    $$("[data-mode]").forEach((el) => el.addEventListener("click", () => setMode(el.dataset.mode)));

    amountEl.addEventListener("input", compute);
    amountInrEl.addEventListener("input", () => {
      const inrVal = Math.max(0, Number(amountInrEl.value) || 0);
      amountEl.value = inrVal > 0
        ? (inrVal / inrRate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : "";
      compute();
    });
    startEl.addEventListener("input", () => {
      syncPlanUI();
      compute();
    });
    daysEl.addEventListener("input", compute);
    daysRange.addEventListener("input", () => {
      daysEl.value = daysRange.value;
      compute();
    });
    viewEl.addEventListener("change", () => {
      state.view = viewEl.value;
      if (state.lastResult) renderTable(state.lastResult);
    });

    $$("[data-amount]").forEach((btn) => {
      btn.addEventListener("click", () => {
        amountEl.value = btn.dataset.amount;
        compute();
      });
    });

    $$("[data-days]").forEach((btn) => {
      btn.addEventListener("click", () => {
        let d = Number(btn.dataset.days) || 365;
        if (state.plan === "locked") d = Math.max(lockDays, d);
        daysEl.value = d;
        daysRange.value = Math.min(Number(daysRange.max) || 3650, d);
        compute();
      });
    });

    const download = $("#calcDownload");
    if (download) {
      download.addEventListener("click", () => {
        if (!state.lastResult) return;
        const monthly = state.plan === "locked" && state.lastResult.payouts.length > 0;
        const csv = monthly ? toPayoutCSV(state.lastResult) : toCSV(state.lastResult);
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = monthly
          ? `monthly-simple-payout-${state.lastResult.days}-days.csv`
          : `day-wise-interest-${state.lastResult.days}-days.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (AC.toast) AC.toast(monthly ? "Monthly payout CSV downloaded." : "Day-wise CSV downloaded.");
      });
    }

    /* ---------- initial state ---------- */
    amountEl.value = "1082.49";
    startEl.value = dateInputValue(new Date());
    daysEl.value = String(Math.max(365, lockDays));
    daysRange.value = String(Math.min(Number(daysRange.max) || 3650, Math.max(365, lockDays)));
    $("#calcFlexRate").textContent = percent(flexRate);
    $("#calcStarterRate").textContent = percent(starterRate);
    $("#calcStarter7Rate").textContent = percent(starter7Rate);
    $("#calcGrowth5Rate").textContent = percent(growth5Rate);
    $("#calcGrowthRate").textContent = percent(growthRate);
    $("#calcLockedRate").textContent = percent(lockedRate);
    $("#calcStarterMeta").textContent = `${AC.planRangeText ? AC.planRangeText("starter", { config: cfg }) : "100–500 USDT"} · no lock-in`;
    $("#calcStarter7Meta").textContent = `${AC.planRangeText ? AC.planRangeText("starter7", { config: cfg }) : "100–500 USDT"} · no lock-in`;
    $("#calcGrowth5Meta").textContent = `${AC.planRangeText ? AC.planRangeText("growth5", { config: cfg }) : "500–1,000 USDT"} · no lock-in`;
    $("#calcGrowthMeta").textContent = `${AC.planRangeText ? AC.planRangeText("growth", { config: cfg }) : "500–1,000 USDT"} · no lock-in`;
    $("#calcHeroFlexRate").textContent = percent(flexRate);
    $("#calcHeroLockedRate").textContent = percent(lockedRate);
    $("#calcHeroLockedName").textContent = lockName;
    $("#calcNoticeFlexRate").textContent = percent(flexRate);
    $("#calcNoticeLockedRate").textContent = percent(lockedRate);
    $("#calcLockedName").textContent = lockName;
    $("#calcLockedHeading").textContent = lockName;
    $("#calcLockedTradeoff").textContent = lockDays === 365 ? "1-year lock" : `${lockDays}-day lock`;
    $("#calcLockedMeta").textContent = `${lockDays}-day lock · monthly simple payout`;
    $("#calcLockDaysOut").textContent = String(lockDays);
    syncPlanUI();
    syncModeUI();
    compute();
  }

  if (typeof document !== "undefined") {
    document.addEventListener("ac:ready", (e) => {
      if (document.body.dataset.page !== "calculator") return;
      try {
        initPage(e.detail && e.detail.user ? window.AC : window.AC);
      } catch (err) {
        console.error("Calculator failed:", err);
      }
    });
  }
})(typeof window !== "undefined" ? window : null);
