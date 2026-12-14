/* ============================================================
   New Fintech Brand — day-wise interest calculator
   Pure calculation helpers. Day-count convention: actual days / 365.
   Shared by the API and the React client so both sides agree.
   ============================================================ */

export const DAYS_PER_YEAR = 365;
export const MONTHS_PER_YEAR = 12;
export const MAX_DAYS = 3650;
export const REST_DAYS = DAYS_PER_YEAR / MONTHS_PER_YEAR; // 30.4167 days per monthly rest
const EPS = 1e-9;

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function parseDateInput(value) {
  if (!value) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  const parts = String(value).split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return new Date();
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function dateInputValue(date) {
  const d = date || new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(date, days) {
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

export function formatDate(date) {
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
 * @param {"monthly"|"daily"} [input.payout] monthly = simple monthly payout schedule
 * @param {Date|string} input.startDate     First day (defaults to today)
 */
export function calculate(input) {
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
      firstDayDate,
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
  let capital = principal; // interest that has been capitalised
  let pending = 0; // interest earned in the current monthly rest
  let period = 0; // completed monthly rests
  let periodStart = 0; // elapsed days at the start of the current payout period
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
    firstDayDate,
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

export function toCSV(result) {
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

export function toPayoutCSV(result) {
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
