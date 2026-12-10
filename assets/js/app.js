/* ============================================================
   New Fintech Brand — page controllers
   Dispatches on document.body[data-page].
   ============================================================ */
(function () {
  "use strict";
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function txMeta(tx) {
    const map = {
      deposit: { label: "Deposit", cls: "in", ico: "deposit" },
      withdraw: { label: "Withdrawal", cls: "out", ico: "withdraw" },
      interest: { label: "Interest", cls: "int", ico: "trend" },
      adjustment: { label: "Adjustment", cls: "int", ico: "wallet" },
      wallet_topup: { label: "Wallet top-up", cls: "in", ico: "wallet" },
      wallet_spend: { label: "Wallet → plan", cls: "out", ico: "wallet" }
    };
    return map[tx.type] || { label: tx.type, cls: "int", ico: "activity" };
  }
  function statusLabel(s) {
    return s === "completed" ? "Completed" : s === "pending" ? "Pending" : s === "rejected" ? "Declined" : s;
  }
  function amountCell(tx) {
    const positive = tx.type === "deposit" || tx.type === "interest" || tx.type === "wallet_topup" || (tx.type === "adjustment" && tx.amount >= 0);
    const sign = positive ? "+" : "−";
    return `<span class="${positive ? "amount-pos" : "amount-neg"}">${sign}${AC.money(Math.abs(tx.amount), { unit: false })}</span>`;
  }
  function txRow(tx) {
    const m = txMeta(tx);
    return `<tr>
      <td>
        <div class="tx-type">
          <span class="tx-ico ${m.cls}">${AC.icon(m.ico)}</span>
          <div><b>${m.label}</b><div class="sub">${AC.escapeHtml(tx.note || "")}</div></div>
        </div>
      </td>
      <td class="right nowrap">${amountCell(tx)}</td>
      <td class="right"><span class="badge ${tx.status}">${statusLabel(tx.status)}</span></td>
      <td class="right nowrap muted">${AC.shortDate(tx.createdAt)}</td>
    </tr>`;
  }

  /* ===================== LANDING ===================== */
  function initLanding(user) {
    const cfg = AC.getConfig();
    let plan = "locked";
    let ratePct = AC.planRate("locked", { config: cfg });

    $$("[data-rate]").forEach((el) => (el.textContent = AC.pct(cfg.monthlyRatePct)));
    $$("[data-locked-rate]").forEach((el) => (el.textContent = AC.pct(cfg.lockedRatePct)));
    $$("[data-plan-rate]").forEach((el) => (el.textContent = AC.pct(AC.planRate(el.dataset.planRate, { config: cfg }))));
    $$("[data-plan-range]").forEach((el) => (el.textContent = AC.planRangeText(el.dataset.planRange, { config: cfg })));
    const starterMinLabel = Number(AC.planRange("starter", { config: cfg }).min || 0)
      .toLocaleString("en-US", { maximumFractionDigits: 2 });
    $$("[data-starter-min]").forEach((el) => (el.textContent = starterMinLabel));

    const lockDays = AC.planDays({ config: cfg });
    const lockName = AC.planLabel("locked", { config: cfg });
    $$("[data-lock-days]").forEach((el) => {
      el.textContent = `${lockDays} day${lockDays === 1 ? "" : "s"}`;
    });
    $$("[data-lock-name]").forEach((el) => (el.textContent = lockName));
    $$("[data-lock-short]").forEach((el) => {
      el.textContent = lockDays === 365 ? "1-year lock" : `${lockDays}-day lock`;
    });

    const amt = $("#calcAmount");
    const months = $("#calcMonths");
    const monthsOut = $("#calcMonthsOut");
    const futureOut = $("#calcFuture");
    const interestOut = $("#calcInterest");
    const monthlyOut = $("#calcMonthly");
    const rateOut = $("#calcRate");
    const future12 = $("#calc12");

    function compute() {
      const p = Math.max(0, Number(String(amt.value).replace(/[^0-9.]/g, "")) || 0);
      let n = Math.max(1, Number(months.value) || 1);
      if (plan === "locked" && n < 12) {
        n = 12;
        months.value = "12";
      }
      const rate = ratePct / 100;
      // The landing quick estimate uses simple interest for both proposed plans.
      // Monthly compounding remains available on the flexible plan in the full calculator.
      const future = p * (1 + rate * n);
      const futureIn12 = p * (1 + rate * 12);
      if (futureOut) futureOut.textContent = AC.money(future);
      if (interestOut) interestOut.textContent = AC.money(future - p);
      if (monthlyOut) monthlyOut.textContent = AC.money(p * rate);
      if (monthsOut) monthsOut.textContent = `${n} month${n === 1 ? "" : "s"}`;
      if (rateOut) rateOut.textContent = AC.pct(ratePct);
      if (future12) future12.textContent = AC.money(futureIn12);
      const lead = $("#calcHelpLead");
      if (lead) lead.textContent = "Simple interest at";
      const label = $("#calcFutureLabel");
      if (label) label.textContent = "Projected balance";
      const monthlyLabel = $("#calcMonthlyLabel");
      if (monthlyLabel) monthlyLabel.textContent = plan === "locked" ? "Interest in month 1" : "Monthly interest";
      const pctFill = ((n - 1) / 59) * 100;
      months.style.setProperty("--pct", pctFill + "%");
    }
    if (amt && months) {
      amt.addEventListener("input", compute);
      months.addEventListener("input", compute);
      $$("[data-amount]").forEach((pill) => {
        pill.addEventListener("click", () => {
          $$("[data-amount]").forEach((p) => p.classList.remove("active"));
          pill.classList.add("active");
          amt.value = pill.dataset.amount;
          compute();
        });
      });
      $$("[data-quick-plan]").forEach((btn) => {
        btn.addEventListener("click", () => {
          plan = btn.dataset.quickPlan === "locked" ? "locked" : "flex";
          ratePct = AC.planRate(plan, { config: cfg });
          $$("[data-quick-plan]").forEach((b) => b.classList.toggle("active", b === btn));
          if (plan === "locked" && Number(months.value) < 12) months.value = "12";
          compute();
        });
      });
      compute();
    }

    // FAQ
    $$(".faq-item").forEach((item) => {
      const q = $(".faq-q", item);
      const a = $(".faq-a", item);
      if (!q || !a) return;
      q.addEventListener("click", () => {
        const open = item.classList.contains("open");
        $$(".faq-item").forEach((i) => {
          i.classList.remove("open");
          const ans = $(".faq-a", i);
          if (ans) ans.style.maxHeight = null;
        });
        if (!open) {
          item.classList.add("open");
          a.style.maxHeight = a.scrollHeight + "px";
        }
      });
    });

    if (user) {
      $$("[data-if-auth]").forEach((el) => (el.style.display = ""));
      $$("[data-if-guest]").forEach((el) => (el.style.display = "none"));
    }
  }

  /* ===================== PLANS ===================== */
  function initPlans(user) {
    const cfg = AC.getConfig();
    const lockDays = AC.planDays({ config: cfg });
    const lockName = lockDays === 365 ? "1-year lock-in" : `${lockDays}-day lock-in`;

    $$("[data-plan-rate]").forEach((el) => {
      el.textContent = AC.pct(AC.planRate(el.dataset.planRate, { config: cfg }));
    });
    $$("[data-plan-range]").forEach((el) => {
      el.textContent = AC.planRangeText(el.dataset.planRange, { config: cfg });
    });
    $$("[data-plan-lock]").forEach((el) => {
      el.textContent = el.dataset.planLock === "locked" ? `${lockDays} days` : "None";
    });
    $$("[data-lock-name]").forEach((el) => (el.textContent = lockName));
    const starterMin = Number(AC.planRange("starter", { config: cfg }).min || 0)
      .toLocaleString("en-US", { maximumFractionDigits: 2 });
    $$("[data-starter-min]").forEach((el) => (el.textContent = starterMin));

    const current = $("#plansCurrentCard");
    const guest = $("#plansGuestNote");
    if (!user) {
      if (current) current.classList.add("hidden");
      if (guest) guest.classList.remove("hidden");
      return;
    }
    if (guest) guest.classList.add("hidden");

    const locked = user.plan === "locked" && user.lockUntil && new Date(user.lockUntil) > new Date();
    const rate = AC.planRate(user.plan, { config: cfg });
    if (current) current.classList.remove("hidden");
    $("#plansBalance").textContent = AC.money(user.balance);
    $("#plansCurrentName").textContent = locked
      ? `${lockName} · ${AC.pct(rate)} p.m. · locked until ${AC.shortDate(user.lockUntil)}`
      : `${AC.planLabel(user.plan, { config: cfg })} · ${AC.pct(rate)} p.m.`;
    const badge = $("#plansCurrentBadge");
    if (badge) {
      badge.textContent = locked ? "Locked" : "Active";
      badge.className = `badge ${locked ? "pending" : "completed"}`;
    }
  }

  /* ===================== LOGIN ===================== */
  function initLogin() {
    const params = new URLSearchParams(location.search);
    const startMode = params.get("mode") === "signup" ? "signup" : "login";

    const tabLogin = $("#tabLogin");
    const tabSignup = $("#tabSignup");
    const formLogin = $("#formLogin");
    const formSignup = $("#formSignup");

    function setMode(mode) {
      const isLogin = mode === "login";
      tabLogin.classList.toggle("active", isLogin);
      tabSignup.classList.toggle("active", !isLogin);
      formLogin.classList.toggle("hidden", !isLogin);
      formSignup.classList.toggle("hidden", isLogin);
    }
    tabLogin.addEventListener("click", () => setMode("login"));
    tabSignup.addEventListener("click", () => setMode("signup"));
    setMode(startMode);

    function dest(user) {
      const next = params.get("next");
      if (next && /^[a-z0-9_-]+\.html(\?.*)?$/i.test(next)) return next;
      return user.role === "admin" ? "admin.html" : "dashboard.html";
    }

    formLogin.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("#loginBtn");
      const err = $("#loginError");
      err.textContent = "";
      btn.disabled = true;
      btn.textContent = "Signing in…";
      try {
        const user = await AC.login($("#loginEmail").value, $("#loginPassword").value);
        AC.toast(`Welcome back, ${AC.escapeHtml(user.name.split(" ")[0])}!`);
        setTimeout(() => location.href = dest(user), 350);
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        btn.textContent = "Sign in";
      }
    });

    formSignup.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("#signupBtn");
      const err = $("#signupError");
      err.textContent = "";
      btn.disabled = true;
      btn.textContent = "Creating account…";
      try {
        const user = await AC.signup({
          name: $("#suName").value,
          email: $("#suEmail").value,
          phone: $("#suPhone").value,
          password: $("#suPassword").value
        });
        AC.toast("Account created. Welcome aboard!");
        setTimeout(() => location.href = dest(user), 350);
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        btn.textContent = "Create account";
      }
    });

    $$("[data-demo-fill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("#loginEmail").value = btn.dataset.email;
        $("#loginPassword").value = btn.dataset.pw;
        setMode("login");
        AC.toast("Demo credentials filled in.", "warn");
      });
    });
  }

  /* ===================== DASHBOARD ===================== */
  function initDashboard(user) {
    const cfg = AC.getConfig();
    const ratePct = AC.planRate(user.plan, { config: cfg });
    const rate = ratePct / 100;
    const np = AC.nextPayout(user);
    const txs = AC.txForUser(user.id);
    const locked = user.plan === "locked" && user.lockUntil && new Date(user.lockUntil) > new Date();

    $("#dashName").textContent = user.name.split(" ")[0];
    $("#dashBalance").textContent = AC.money(user.balance);
    $("#dashInterest").textContent = AC.money(user.totalInterest);
    $("#dashDeposited").textContent = AC.money(user.totalDeposited);
    const dashWallet = $("#dashWallet");
    if (dashWallet) dashWallet.textContent = AC.money(AC.walletBalance(user.id));
    $("#dashPlan").textContent = locked ? AC.planLabel("locked") : AC.planLabel(user.plan);
    $("#dashNextRate").textContent = AC.pct(ratePct);
    $("#dashProjectionRate").textContent = AC.pct(ratePct);
    $("#dashNextAmount").textContent = AC.money(user.balance * rate);
    const compounding = $("#dashCompounding");
    if (compounding) compounding.textContent = locked ? "Monthly simple payout" : "Monthly compound";
    const projectionNote = $("#dashProjectionNote");
    if (projectionNote) {
      projectionNote.innerHTML = locked
        ? `Simple interest at ${AC.pct(ratePct)} monthly on your locked principal, paid out monthly and not reinvested. Illustrative only.`
        : `Compounding at ${AC.pct(ratePct)} monthly on your current balance. Illustrative only.`;
    }
    const projectionSub = $("#dashProjectionSub");
    if (projectionSub) projectionSub.textContent = locked ? "Principal plus simple interest paid" : "If you don't withdraw";
    $("#dashNextDate").textContent = np ? AC.shortDate(np.date.toISOString()) : "—";
    $("#dashNextDays").textContent = np ? (np.days === 0 ? "due today" : `in ${np.days} day${np.days === 1 ? "" : "s"}`) : "";
    $("#dashBalanceSmall").textContent = AC.money(user.balance);
    $("#dashMemberSince").textContent = AC.shortDate(user.createdAt);
    const statusBadge = $("#dashStatusBadge");
    if (statusBadge) {
      statusBadge.textContent = locked ? "Locked" : "Active";
      statusBadge.className = "badge " + (locked ? "pending" : "completed");
    }
    const delta = $("#dashDelta");
    if (delta) {
      delta.innerHTML = locked
        ? `Earning ${AC.pct(ratePct)} monthly · locked until ${AC.shortDate(user.lockUntil)}`
        : `Earning ${AC.pct(ratePct)} monthly · ${AC.planShortLabel(user.plan)} plan`;
    }
    if (locked) {
      const lockRow = $("#dashLockRow");
      if (lockRow) lockRow.classList.remove("hidden");
      $("#dashLockUntil").textContent = AC.shortDate(user.lockUntil);
    }

    // Recent transactions
    const recent = $("#recentTx");
    if (recent) {
      if (!txs.length) {
        recent.innerHTML = `<tr><td colspan="4"><div class="empty">No activity yet. Make your first deposit to start earning.</div></td></tr>`;
      } else {
        recent.innerHTML = txs.slice(0, 6).map(txRow).join("");
      }
    }

    // 6-month projection
    const bars = $("#projectionBars");
    if (bars) {
      const values = [];
      let bal = user.balance || 1;
      for (let i = 0; i < 6; i++) {
        if (locked) {
          values.push((user.balance || 0) + (user.balance || 0) * rate * (i + 1));
        } else {
          bal = bal * (1 + rate);
          values.push(bal);
        }
      }
      const max = Math.max(...values);
      const now = new Date();
      bars.innerHTML = values.map((v, i) => {
        const d = AC.addMonths(now, i + 1);
        const h = Math.max(8, Math.round((v / max) * 100));
        const lbl = d.toLocaleDateString("en-IN", { month: "short" });
        return `<div class="bar-col" title="${AC.money(v)}"><div class="bar" style="height:${h}%"></div><span>${lbl}</span></div>`;
      }).join("");
    }

    // Simulated banner for admin
    if (user.role === "admin") {
      const n = $("#adminHint");
      if (n) n.classList.remove("hidden");
    }
  }

  /* ===================== WALLET ===================== */
  function initWallet(user) {
    const cfg = AC.getConfig();
    const guest = !user;
    const guestState = { walletBalance: 0, totalWalletAdded: 0, totalCardFees: 0 };
    const form = $("#walletForm");
    const amt = $("#walletAmount");
    const amtInr = $("#walletAmountInr");
    const inrRate = Number(AC.inrPerUsdt) > 0 ? Number(AC.inrPerUsdt) : 92.38;
    const methodInputs = $$('input[name="wmethod"]');
    const btn = $("#walletBtn");
    if (!form || !amt) return;

    $("#walletMin").textContent = AC.money(cfg.minWalletTopUp || AC.toUsdt(100));
    $("#walletMax").textContent = AC.money(cfg.maxDeposit);

    function walletUser() {
      return guest ? guestState : (AC.getUser(user.id) || user);
    }

    function selectedMethod() {
      return (($('input[name="wmethod"]:checked') || {}).value) || "upi";
    }

    function render() {
      const fresh = walletUser();
      $("#walletBalance").textContent = AC.money(fresh.walletBalance || 0);
      $("#walletBalanceInline").textContent = AC.money(fresh.walletBalance || 0);
      $("#walletAdded").textContent = AC.money(fresh.totalWalletAdded || 0);
      $("#walletFees").textContent = AC.money(fresh.totalCardFees || 0);

      const badge = $("#walletStatusBadge");
      if (badge) {
        badge.textContent = guest ? "Preview" : "Ready to use";
        badge.className = "badge " + (guest ? "pending" : "completed");
      }
      const notice = $("#walletGuestNotice");
      if (notice) notice.classList.toggle("hidden", !guest);

      const txs = guest ? [] : AC.walletTxForUser(user.id);
      const body = $("#walletTxBody");
      if (body) {
        body.innerHTML = txs.length
          ? txs.map(txRow).join("")
          : `<tr><td colspan="4"><div class="empty">${guest ? "Sign in to see wallet activity." : "No wallet activity yet. Add money above to get started."}</div></td></tr>`;
      }
    }

    function sync() {
      const paid = Math.max(0, Number(amt.value) || 0);
      if (amtInr && document.activeElement !== amtInr) {
        amtInr.value = paid > 0 ? (paid * inrRate).toFixed(2) : "";
      }
      const method = selectedMethod();
      const { pct, fee, credit } = AC.walletFee(paid, method);
      const fresh = walletUser();
      const balance = Number(fresh.walletBalance) || 0;

      $("#walletSumAmount").textContent = AC.money(paid);
      $("#walletSumFee").textContent = fee > 0 ? AC.money(fee) : "Free";
      $("#walletSumCredit").textContent = AC.money(credit);
      $("#walletSumNew").textContent = AC.money(balance + credit);
      $("#walletFeeTag").textContent = `${AC.pct(pct)} fee`;
      btn.textContent = guest ? "Sign in to add money" : `Add ${AC.money(credit)} to wallet`;

      const note = $("#walletFeeNoteText");
      if (note) {
        note.innerHTML = method === "credit"
          ? `A ${AC.pct(pct)} service charge of <b>${AC.money(fee)}</b> is deducted, so <b>${AC.money(credit)}</b> will be added to your wallet.`
          : `No service charge on this method. The full <b>${AC.money(paid)}</b> will be added to your wallet.`;
      }
    }

    methodInputs.forEach((input) => input.addEventListener("change", () => {
      $$(".pay-method").forEach((p) => p.classList.remove("selected"));
      const parent = input.closest(".pay-method");
      if (parent) parent.classList.add("selected");
      sync();
    }));
    amt.addEventListener("input", sync);
    amtInr.addEventListener("input", () => {
      const inrVal = Math.max(0, Number(amtInr.value) || 0);
      amt.value = inrVal > 0 ? (inrVal / inrRate).toFixed(2) : "";
      sync();
    });
    $$("[data-wallet-amount]").forEach((pill) => {
      pill.addEventListener("click", () => {
        amt.value = pill.dataset.walletAmount;
        sync();
      });
    });
    const focusBtn = $("#walletFocusBtn");
    if (focusBtn) {
      focusBtn.addEventListener("click", () => {
        amt.focus();
        amt.select();
        form.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }

    const demoBtn = $("#walletDemoLogin");
    if (demoBtn) {
      demoBtn.addEventListener("click", async () => {
        demoBtn.disabled = true;
        demoBtn.textContent = "Signing in…";
        try {
          await AC.login("investor@newfintechbrand.demo", "Investor123!");
          location.reload();
        } catch (ex) {
          AC.toast(ex.message, "error");
          demoBtn.disabled = false;
          demoBtn.textContent = "Sign in as demo investor";
        }
      });
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const err = $("#walletError");
      err.textContent = "";
      const paid = Number(amt.value);
      const method = selectedMethod();
      if (!(paid > 0)) {
        err.textContent = "Enter a valid amount.";
        return;
      }
      if (guest) {
        err.textContent = "Sign in to add money. Use “Sign in as demo investor” above for one-click access.";
        const n = $("#walletGuestNotice");
        if (n) n.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (!$("#walletAgree").checked) {
        err.textContent = "Please acknowledge the demo disclosure to continue.";
        return;
      }
      const original = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Adding money…";
      try {
        const res = AC.walletTopUp(user.id, paid, method);
        render();
        sync();
        $("#walletAgree").checked = false;
        AC.toast(
          method === "credit"
            ? `${AC.money(res.credit)} added to wallet. ${AC.money(res.fee)} credit-card service charge deducted.`
            : `${AC.money(res.credit)} added to wallet. No service charge.`
        );
      } catch (ex) {
        err.textContent = ex.message;
        btn.textContent = original;
      } finally {
        btn.disabled = false;
      }
    });

    sync();
    render();
  }

  /* ===================== DEPOSIT ===================== */
  function initDeposit(user) {
    const cfg = AC.getConfig();
    const form = $("#depositForm");
    const amt = $("#depAmount");
    const amtInr = $("#depAmountInr");
    const inrRate = Number(AC.inrPerUsdt) > 0 ? Number(AC.inrPerUsdt) : 92.38;
    const methodInputs = $$('input[name="pmethod"]');
    const requestedRaw = new URLSearchParams(location.search).get("plan");
    const requestedPay = new URLSearchParams(location.search).get("pay");
    const walletBal = AC.walletBalance(user.id);
    let depPlan = user.plan === "locked"
      ? "locked"
      : (requestedRaw && AC.PLAN_IDS.indexOf(requestedRaw) >= 0 ? requestedRaw : AC.normalizePlan(user.plan));
    const lockDays = AC.planDays();
    const lockName = lockDays === 365 ? "1-year lock-in" : `${lockDays}-day lock-in`;
    $("#depBalance").textContent = AC.money(user.balance);
    $("#depFlexRate").textContent = AC.pct(AC.planRate("flex", { config: cfg }));
    $("#depStarterRate").textContent = AC.pct(AC.planRate("starter", { config: cfg }));
    $("#depStarter7Rate").textContent = AC.pct(AC.planRate("starter7", { config: cfg }));
    $("#depGrowth5Rate").textContent = AC.pct(AC.planRate("growth5", { config: cfg }));
    $("#depGrowthRate").textContent = AC.pct(AC.planRate("growth", { config: cfg }));
    $("#depLockedRate").textContent = AC.pct(cfg.lockedRatePct);
    $("#depLockedRateNote").textContent = AC.pct(cfg.lockedRatePct);
    $("#depLockedName").textContent = lockName;
    $("#depLockedMeta").textContent = `${lockDays}-day lock · monthly simple payout`;
    $("#depStarterMeta").textContent = `${AC.planRangeText("starter", { config: cfg })} · no lock-in`;
    $("#depStarter7Meta").textContent = `${AC.planRangeText("starter7", { config: cfg })} · no lock-in`;
    $("#depGrowth5Meta").textContent = `${AC.planRangeText("growth5", { config: cfg })} · no lock-in`;
    $("#depGrowthMeta").textContent = `${AC.planRangeText("growth", { config: cfg })} · no lock-in`;

    const walletOption = $("#walletOption");
    const walletAvailNote = $("#walletAvailNote");
    if (walletBal > 0) {
      if (walletOption) walletOption.classList.remove("hidden");
      if (walletAvailNote) walletAvailNote.textContent = `${AC.money(walletBal)} available · no service charge`;
    }

    function planName(plan) {
      return plan === "locked" ? lockName : AC.planShortLabel(plan);
    }

    function syncPlan() {
      const locked = depPlan === "locked";
      $$("[data-dep-plan]").forEach((el) => {
        const on = el.dataset.depPlan === depPlan;
        el.classList.toggle("active", on);
        el.setAttribute("aria-pressed", on ? "true" : "false");
      });
      const rate = AC.planRate(depPlan, { config: cfg });
      const range = AC.planRange(depPlan, { config: cfg });
      $("#depPlanName").textContent = `${planName(depPlan)} · ${AC.pct(rate)} p.m.`;
      $("#depLockStatus").textContent = locked ? `${lockDays} days` : "None";
      $("#depLockNote").classList.toggle("hidden", !locked);
      $("#depMin").textContent = AC.money(range.min);
      $("#depMax").textContent = AC.money(range.max);
      const hint = $("#depRangeHint");
      if (hint) {
        hint.textContent = `${planName(depPlan)} plan · minimum ${AC.money(range.min)} · maximum ${AC.money(range.max)} per deposit.`;
      }
      if (locked) {
        const d = new Date();
        d.setDate(d.getDate() + lockDays);
        $("#depLockDate").textContent = AC.shortDate(d.toISOString());
      }
    }
    $$("[data-dep-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = AC.normalizePlan(btn.dataset.depPlan);
        if (user.plan === "locked" && next !== "locked") {
          AC.toast("Your existing balance is locked. The new deposit stays in the locked plan until maturity.", "warn");
          return;
        }
        depPlan = next;
        syncPlan();
      });
    });
    syncPlan();

    // Only offer Stripe when a Payment Link is configured.
    const stripeOpt = $("#stripeOption");
    if (stripeOpt && !cfg.stripeLink) stripeOpt.classList.add("hidden");
    if (cfg.stripeLink && cfg.paymentMode === "stripe") {
      const r = $("#pmStripe");
      if (r) r.checked = true;
    }
    if (requestedPay === "wallet" && walletBal > 0) {
      const w = $("#pmWallet");
      if (w) w.checked = true;
    }
    $$(".pay-method").forEach((p) => p.classList.remove("selected"));
    const checkedInit = $('input[name="pmethod"]:checked');
    if (checkedInit) {
      const p = checkedInit.closest(".pay-method");
      if (p) p.classList.add("selected");
    }

    function sync() {
      const a = Math.max(0, Number(amt.value) || 0);
      if (amtInr && document.activeElement !== amtInr) {
        amtInr.value = a > 0 ? (a * inrRate).toFixed(2) : "";
      }
      const method = ($('input[name="pmethod"]:checked') || {}).value || "demo";
      const fee = method === "stripe" ? AC.walletFee(a, "credit").fee : 0;
      const credited = AC.round2(a - fee);
      $("#sumAmount").textContent = AC.money(a, { unit: false });
      $("#sumFee").textContent = AC.money(fee, { unit: false });
      $("#depCredit").textContent = AC.money(credited, { unit: false });
      $("#sumNew").textContent = AC.money(user.balance + credited, { unit: false });
      const inr = (n) => `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      $("#sumAmountInr").textContent = inr(a * inrRate);
      $("#sumFeeInr").textContent = inr(fee * inrRate);
      $("#depCreditInr").textContent = inr(credited * inrRate);
      $("#sumNewInr").textContent = inr((user.balance + credited) * inrRate);
      const strike = $("#stripeNote");
      if (strike) strike.classList.toggle("hidden", method !== "stripe");
    }
    amt.addEventListener("input", sync);
    amtInr.addEventListener("input", () => {
      const inrVal = Math.max(0, Number(amtInr.value) || 0);
      amt.value = inrVal > 0 ? (inrVal / inrRate).toFixed(2) : "";
      sync();
    });
    methodInputs.forEach((i) => i.addEventListener("change", () => {
      $$(".pay-method").forEach((p) => p.classList.remove("selected"));
      const parent = i.closest(".pay-method");
      if (parent) parent.classList.add("selected");
      sync();
    }));
    $$("[data-dep]").forEach((pill) => {
      pill.addEventListener("click", () => {
        amt.value = pill.dataset.dep;
        sync();
      });
    });
    sync();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = $("#depError");
      err.textContent = "";
      const amount = Number(amt.value);
      const method = ($('input[name="pmethod"]:checked') || {}).value || "demo";
      if (!$("#depAgree").checked) {
        err.textContent = "Please acknowledge the demo disclosure to continue.";
        return;
      }
      const applied = method === "stripe" ? AC.walletFee(amount, "credit").credit : amount;
      const range = AC.planRange(depPlan, { config: cfg });
      if (!(applied > 0)) {
        err.textContent = "Enter a valid deposit amount.";
        return;
      }
      if (applied < range.min) {
        err.textContent = `Minimum for the ${planName(depPlan)} plan is ${AC.money(range.min)}.`;
        return;
      }
      if (applied > range.max) {
        err.textContent = `Maximum for the ${planName(depPlan)} plan is ${AC.money(range.max)}.`;
        return;
      }
      const btn = $("#depBtn");
      btn.disabled = true;
      btn.textContent = "Processing…";
      try {
        const planNote = depPlan === "locked" ? lockName : AC.planLabel(depPlan, { config: cfg });
        if (method === "wallet") {
          AC.payFromWallet(user.id, amount, depPlan, `Wallet deposit · ${planNote}`);
          AC.toast(`Deposit of ${AC.money(amount)} moved from your wallet to the ${planNote} plan.`);
          setTimeout(() => location.href = "dashboard.html", 550);
          return;
        }
        if (method === "stripe" && cfg.stripeLink) {
          const { fee, credit } = AC.walletFee(amount, "credit");
          AC.deposit(user.id, credit, `Deposit via Stripe card (2% fee ${AC.money(fee)}) · ${planNote}`, { status: "pending", plan: depPlan });
          AC.toast("Redirecting to Stripe checkout…", "warn");
          window.open(cfg.stripeLink, "_blank", "noopener");
          setTimeout(() => location.href = "transactions.html", 900);
          return;
        }
        AC.deposit(user.id, amount, `Deposit — demo instant credit · ${planNote}`, { status: "completed", plan: depPlan });
        AC.toast(`Deposit of ${AC.money(amount)} credited to the ${planNote} plan.`);
        setTimeout(() => location.href = "dashboard.html", 500);
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        btn.textContent = "Confirm deposit";
      }
    });
  }

  /* ===================== WITHDRAW ===================== */
  function initWithdraw(user) {
    const cfg = AC.getConfig();
    const form = $("#withdrawForm");
    const amt = $("#wdAmount");
    const amtInr = $("#wdAmountInr");
    const inrRate = Number(AC.inrPerUsdt) > 0 ? Number(AC.inrPerUsdt) : 92.38;
    const nameEl = $("#wdName");
    const mobileEl = $("#wdMobile");
    const bankEl = $("#wdBank");
    const ifscEl = $("#wdIfsc");
    const accountEl = $("#wdAccount");

    // Prefill what we already know about the investor.
    if (nameEl && !nameEl.value) nameEl.value = user.name || "";
    if (mobileEl && !mobileEl.value) mobileEl.value = user.phone || "";
    if (ifscEl) {
      ifscEl.addEventListener("input", () => {
        ifscEl.value = ifscEl.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
      });
    }

    function readPayout() {
      const name = (nameEl ? nameEl.value : "").trim();
      const bank = (bankEl ? bankEl.value : "").trim();
      const account = (accountEl ? accountEl.value : "").replace(/[\s-]+/g, "");
      const ifsc = (ifscEl ? ifscEl.value : "").trim().toUpperCase();
      let mobile = (mobileEl ? mobileEl.value : "").replace(/\D/g, "");
      if (mobile.length === 12 && mobile.startsWith("91")) mobile = mobile.slice(2);
      if (mobile.length === 11 && mobile.startsWith("0")) mobile = mobile.slice(1);

      if (name.length < 2) return { field: nameEl, message: "Enter the account holder's full name." };
      if (!/^[6-9]\d{9}$/.test(mobile)) return { field: mobileEl, message: "Enter a valid 10-digit mobile number." };
      if (bank.length < 2) return { field: bankEl, message: "Enter the bank name." };
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return { field: ifscEl, message: "Enter a valid 11-character IFSC code, e.g. SBIN0001234." };
      if (!/^\d{9,18}$/.test(account)) return { field: accountEl, message: "Enter a valid bank account number (9–18 digits)." };
      return { value: { name, bank, account, ifsc, mobile } };
    }

    $("#wdAvailable").textContent = AC.money(user.balance);
    $("#wdMin").textContent = AC.money(cfg.minWithdraw);
    $("#wdBalance").textContent = AC.money(user.balance);
    const wdRate = $("#wdRate");
    if (wdRate) wdRate.textContent = AC.pct(AC.planRate(user.plan, { config: cfg }));

    const locked = user.plan === "locked" && user.lockUntil && new Date(user.lockUntil) > new Date();
    if (locked) {
      const note = $("#wdLockNotice");
      if (note) note.classList.remove("hidden");
      const date = $("#wdLockDate");
      if (date) date.textContent = AC.shortDate(user.lockUntil);
      const badge = $("#wdPlanBadge");
      if (badge) { badge.textContent = "Locked"; badge.className = "badge pending"; }
      const btn = $("#wdBtn");
      if (btn) { btn.disabled = true; btn.textContent = `Locked until ${AC.shortDate(user.lockUntil)}`; }
    }

    function sync() {
      const a = Math.max(0, Number(amt.value) || 0);
      if (amtInr && document.activeElement !== amtInr) {
        amtInr.value = a > 0 ? (a * inrRate).toFixed(2) : "";
      }
      $("#wdSumAmount").textContent = AC.money(a);
      $("#wdSumRemaining").textContent = AC.money(Math.max(0, user.balance - a));
    }
    amt.addEventListener("input", sync);
    amtInr.addEventListener("input", () => {
      const inrVal = Math.max(0, Number(amtInr.value) || 0);
      amt.value = inrVal > 0 ? (inrVal / inrRate).toFixed(2) : "";
      sync();
    });
    $("#wdMax").addEventListener("click", () => { amt.value = user.balance; sync(); });
    sync();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = $("#wdError");
      err.textContent = "";
      const amount = Number(amt.value);
      const payout = readPayout();
      if (payout.message) {
        err.textContent = payout.message;
        if (payout.field) payout.field.focus();
        return;
      }
      if (!$("#wdAgree").checked) {
        err.textContent = "Please confirm the withdrawal details.";
        return;
      }
      const btn = $("#wdBtn");
      btn.disabled = true;
      btn.textContent = "Submitting…";
      try {
        AC.requestWithdraw(user.id, amount, undefined, payout.value);
        AC.toast(`Withdrawal request for ${AC.money(amount)} submitted to ${payout.value.bank} (A/C ending ${payout.value.account.slice(-4)}).`);
        setTimeout(() => location.href = "transactions.html", 550);
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        btn.textContent = "Request withdrawal";
      }
    });
  }

  /* ===================== TRANSACTIONS ===================== */
  function initTransactions(user) {
    const txs = AC.txForUser(user.id);
    const body = $("#txBody");
    const empty = $("#txEmpty");
    let filter = "all";

    function render() {
      const list = txs.filter((t) => {
        if (filter === "all") return true;
        if (filter === "wallet") return t.type === "wallet_topup" || t.type === "wallet_spend";
        return t.type === filter;
      });
      if (!list.length) {
        body.innerHTML = "";
        empty.classList.remove("hidden");
      } else {
        empty.classList.add("hidden");
        body.innerHTML = list.map(txRow).join("");
      }
    }
    $$("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$("[data-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        filter = btn.dataset.filter;
        render();
      });
    });
    render();

    const totalIn = txs.filter((t) => (t.type === "deposit" || t.type === "interest") && t.status === "completed")
      .reduce((s, t) => s + t.amount, 0);
    const totalOut = txs.filter((t) => t.type === "withdraw" && t.status === "completed")
      .reduce((s, t) => s + t.amount, 0);
    $("#txIn").textContent = AC.money(totalIn);
    $("#txOut").textContent = AC.money(totalOut);
    $("#txCount").textContent = txs.length;
    $("#txBalance").textContent = AC.money(user.balance);
  }

  /* ===================== boot ===================== */
  document.addEventListener("ac:ready", (e) => {
    const user = e.detail.user;
    const page = document.body.dataset.page;
    try {
      if (page === "landing") initLanding(user);
      else if (page === "plans") initPlans(user);
      else if (page === "login") initLogin();
      else if (page === "dashboard" && user) initDashboard(user);
      else if (page === "wallet") initWallet(user);
      else if (page === "deposit" && user) initDeposit(user);
      else if (page === "withdraw" && user) initWithdraw(user);
      else if (page === "transactions" && user) initTransactions(user);
    } catch (err) {
      console.error(err);
    }
  });
})();
