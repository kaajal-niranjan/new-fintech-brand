/* ============================================================
   New Fintech Brand — admin controllers
   ============================================================ */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  function statusBadge(s) {
    const labels = { active: "Active", suspended: "Suspended", completed: "Completed", pending: "Pending", rejected: "Declined" };
    return `<span class="badge ${s}">${labels[s] || s}</span>`;
  }

  function askValue(opts) {
    return new Promise((resolve) => {
      const bd = document.createElement("div");
      bd.className = "modal-backdrop";
      bd.innerHTML = `
        <div class="modal">
          <h3>${AC.escapeHtml(opts.title || "Enter value")}</h3>
          ${opts.message ? `<p>${opts.message}</p>` : ""}
          <div class="field">
            <label>${AC.escapeHtml(opts.label || "Value")}</label>
            <input class="input" id="askInput" type="${opts.type || "text"}" placeholder="${AC.escapeHtml(opts.placeholder || "")}" value="${AC.escapeHtml(opts.value || "")}" />
          </div>
          <div class="modal-actions">
            <button class="btn btn-ghost" data-no>Cancel</button>
            <button class="btn btn-primary" data-yes>${AC.escapeHtml(opts.confirmText || "Save")}</button>
          </div>
        </div>`;
      document.body.appendChild(bd);
      const input = $("#askInput", bd);
      input.focus();
      const done = (v) => { bd.remove(); resolve(v); };
      bd.querySelector("[data-yes]").onclick = () => done(input.value);
      bd.querySelector("[data-no]").onclick = () => done(null);
      bd.addEventListener("click", (ev) => { if (ev.target === bd) done(null); });
      input.addEventListener("keydown", (ev) => { if (ev.key === "Enter") done(input.value); });
    });
  }

  document.addEventListener("ac:ready", (e) => {
    const admin = e.detail.user;
    if (document.body.dataset.page !== "admin" || !admin) return;

    const root = document;

    /* ---------- tabs ---------- */
    $$("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$("[data-tab]").forEach((b) => b.classList.remove("active"));
        $$(".admin-section").forEach((s) => s.classList.remove("active"));
        btn.classList.add("active");
        const target = $("#tab-" + btn.dataset.tab);
        if (target) target.classList.add("active");
        location.hash = btn.dataset.tab;
      });
    });
    const start = (location.hash || "").replace("#", "");
    if (start) {
      const b = $(`[data-tab="${start}"]`);
      if (b) b.click();
    }

    /* ---------- render ---------- */
    function renderAll() {
      const db = AC.loadDB();
      const users = db.users.filter((u) => u.role === "user");
      const totalBalance = users.reduce((s, u) => s + u.balance, 0);
      const totalInterest = users.reduce((s, u) => s + (u.totalInterest || 0), 0);
      const pendingWd = db.transactions.filter((t) => t.type === "withdraw" && t.status === "pending");
      const pendingDep = db.transactions.filter((t) => t.type === "deposit" && t.status === "pending");

      $("#aStatUsers").textContent = users.length;
      $("#aStatBalance").textContent = AC.money(totalBalance);
      $("#aStatInterest").textContent = AC.money(totalInterest);
      $("#aStatPending").textContent = pendingWd.length + pendingDep.length;

      // users
      const ub = $("#usersBody");
      ub.innerHTML = users.length ? users.map((u) => {
        const active = u.status === "active";
        const isLocked = u.plan === "locked" && u.lockUntil && new Date(u.lockUntil) > new Date();
        return `<tr>
          <td>
            <div class="name">
              <span class="avatar">${AC.initials(u.name)}</span>
              <div><b>${AC.escapeHtml(u.name)}</b><div class="sub">${AC.escapeHtml(u.email)} · ${isLocked ? `Locked until ${AC.shortDate(u.lockUntil)}` : AC.planShortLabel(u.plan)}</div></div>
            </div>
          </td>
          <td>${statusBadge(u.status)}</td>
          <td class="right mono">${AC.money(u.balance, { unit: false })}</td>
          <td class="right mono">${AC.money(u.totalInterest || 0, { unit: false })}</td>
          <td class="right muted nowrap">${AC.shortDate(u.createdAt)}</td>
          <td class="right nowrap">
            <button class="btn btn-ghost btn-sm" data-action="credit" data-id="${u.id}" title="Credit one month of interest">+ Interest</button>
            <button class="btn btn-ghost btn-sm" data-action="adjust" data-id="${u.id}">Adjust</button>
            <button class="btn ${active ? "btn-danger" : "btn-ghost"} btn-sm" data-action="${active ? "suspend" : "activate"}" data-id="${u.id}">${active ? "Suspend" : "Activate"}</button>
          </td>
        </tr>`;
      }).join("") : `<tr><td colspan="6"><div class="empty">No investors yet.</div></td></tr>`;

      // withdrawals
      const wb = $("#wdBody");
      const wdRows = db.transactions
        .filter((t) => t.type === "withdraw")
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      wb.innerHTML = wdRows.length ? wdRows.map((t) => {
        const u = db.users.find((x) => x.id === t.userId);
        const pending = t.status === "pending";
        const p = t.payout;
        const payoutHtml = p && (p.account || p.bank) ? `
          <div class="sub" style="margin-top:6px;line-height:1.55">
            <b style="color:var(--text)">Bank transfer</b><br>
            ${AC.escapeHtml(p.name || "—")}<br>
            A/C ${AC.escapeHtml(p.account || "—")} · ${AC.escapeHtml(p.bank || "—")}<br>
            IFSC ${AC.escapeHtml(p.ifsc || "—")} · ${AC.escapeHtml(p.mobile || "—")}
          </div>` : "";
        return `<tr>
          <td>${u ? `<b>${AC.escapeHtml(u.name)}</b><div class="sub">${AC.escapeHtml(u.email)}</div>` : "—"}${payoutHtml}</td>
          <td class="right mono">${AC.money(t.amount, { unit: false })}</td>
          <td class="right">${statusBadge(t.status)}</td>
          <td class="right muted nowrap">${AC.shortDate(t.createdAt)}</td>
          <td class="right nowrap">
            ${pending ? `
              <button class="btn btn-primary btn-sm" data-action="approve-wd" data-id="${t.id}">Approve</button>
              <button class="btn btn-danger btn-sm" data-action="reject-wd" data-id="${t.id}">Reject</button>` : `<span class="muted tiny">No action</span>`}
          </td>
        </tr>`;
      }).join("") : `<tr><td colspan="5"><div class="empty">No withdrawal requests.</div></td></tr>`;

      // deposits
      const db2 = $("#depBody");
      const depRows = db.transactions
        .filter((t) => t.type === "deposit")
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      db2.innerHTML = depRows.length ? depRows.map((t) => {
        const u = db.users.find((x) => x.id === t.userId);
        const pending = t.status === "pending";
        return `<tr>
          <td>${u ? `<b>${AC.escapeHtml(u.name)}</b><div class="sub">${AC.escapeHtml(u.email)}</div>` : "—"}</td>
          <td class="right mono">${AC.money(t.amount, { unit: false })}</td>
          <td class="right">${statusBadge(t.status)}</td>
          <td class="muted">${AC.escapeHtml(t.note || "")}</td>
          <td class="right muted nowrap">${AC.shortDate(t.createdAt)}</td>
          <td class="right nowrap">${pending ? `<button class="btn btn-primary btn-sm" data-action="complete-dep" data-id="${t.id}">Mark paid</button>` : `<span class="muted tiny">—</span>`}</td>
        </tr>`;
      }).join("") : `<tr><td colspan="6"><div class="empty">No deposits yet.</div></td></tr>`;

      // all tx
      const ab = $("#allTxBody");
      const all = AC.allTx();
      ab.innerHTML = all.length ? all.map((t) => {
        const u = db.users.find((x) => x.id === t.userId);
        const sign = (t.type === "deposit" || t.type === "interest" || (t.type === "adjustment" && t.amount >= 0)) ? "+" : "−";
        const cls = sign === "+" ? "amount-pos" : "amount-neg";
        return `<tr>
          <td>${u ? AC.escapeHtml(u.name) : "—"}</td>
          <td style="text-transform:capitalize">${t.type}</td>
          <td class="right ${cls} mono">${sign}${AC.money(Math.abs(t.amount), { unit: false })}</td>
          <td class="right">${statusBadge(t.status)}</td>
          <td class="right muted nowrap">${AC.shortDate(t.createdAt)}</td>
        </tr>`;
      }).join("") : `<tr><td colspan="5"><div class="empty">No transactions.</div></td></tr>`;

      // settings
      const cfg = db.config;
      $("#setBrand").value = cfg.brand;
      $("#setRate").value = cfg.monthlyRatePct;
      $("#setLockedRate").value = cfg.lockedRatePct;
      $("#setStarterRate").value = cfg.starterRatePct;
      $("#setStarter7Rate").value = cfg.starter7RatePct;
      $("#setGrowth5Rate").value = cfg.growth5RatePct;
      $("#setGrowthRate").value = cfg.growthRatePct;
      $("#setStarterMin").value = cfg.starterMinUsdt;
      $("#setStarterMax").value = cfg.starterMaxUsdt;
      $("#setGrowthMin").value = cfg.growthMinUsdt;
      $("#setGrowthMax").value = cfg.growthMaxUsdt;
      $("#setLockDays").value = cfg.lockPeriodDays;
      $("#setMinDep").value = cfg.minDeposit;
      $("#setMinWd").value = cfg.minWithdraw;
      $("#setMaxDep").value = cfg.maxDeposit;
      $("#setCurrency").value = "USDT";
      $("#setPayMode").value = cfg.paymentMode;
      $("#setStripe").value = cfg.stripeLink || "";
      $("#setEmail").value = cfg.supportEmail;
    }

    /* ---------- actions ---------- */
    document.addEventListener("click", async (ev) => {
      const btn = ev.target.closest("[data-action]");
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;

      if (action === "credit") {
        const ok = await AC.confirmDialog({
          title: "Credit monthly interest?",
          message: "This credits one month of interest to this investor. Locked-plan interest is recorded as a simple payout and is not added to principal.",
          confirmText: "Credit interest"
        });
        if (!ok) return;
        const tx = AC.creditInterestNow(id);
        AC.toast(tx ? `Credited ${AC.money(tx.amount)}.` : "Nothing to credit (zero balance).", tx ? "success" : "warn");
        renderAll();
      }

      if (action === "adjust") {
        const val = await askValue({
          title: "Adjust balance",
          message: "Enter a positive amount to credit or a negative amount to debit. This records an adjustment transaction.",
          label: "Amount in USDT (e.g. 5 or -2)",
          type: "number",
          placeholder: "0.00"
        });
        if (val === null || val === "") return;
        const n = Number(val);
        if (!isFinite(n) || n === 0) return AC.toast("Enter a non-zero number.", "error");
        AC.adjustBalance(id, n, "Manual admin adjustment");
        AC.toast(`Balance adjusted by ${AC.money(n)}.`);
        renderAll();
      }

      if (action === "suspend" || action === "activate") {
        const suspending = action === "suspend";
        const ok = await AC.confirmDialog({
          title: suspending ? "Suspend investor?" : "Reactivate investor?",
          message: suspending
            ? "A suspended investor cannot sign in and stops accruing interest."
            : "This investor will be able to sign in and accrue interest again.",
          confirmText: suspending ? "Suspend" : "Activate",
          danger: suspending
        });
        if (!ok) return;
        AC.updateUser(id, suspending
          ? { status: "suspended" }
          : { status: "active", lastInterestAt: new Date().toISOString() });
        AC.toast(suspending ? "Investor suspended." : "Investor activated.", suspending ? "warn" : "success");
        renderAll();
      }

      if (action === "approve-wd") {
        const ok = await AC.confirmDialog({
          title: "Approve withdrawal?",
          message: "Confirm that the payout has been sent. The hold is released and the withdrawal is marked completed.",
          confirmText: "Approve payout"
        });
        if (!ok) return;
        AC.approveWithdraw(id);
        AC.toast("Withdrawal approved.");
        renderAll();
      }

      if (action === "reject-wd") {
        const ok = await AC.confirmDialog({
          title: "Reject withdrawal?",
          message: "The held amount will be returned to the investor's available balance.",
          confirmText: "Reject & refund",
          danger: true
        });
        if (!ok) return;
        AC.rejectWithdraw(id);
        AC.toast("Withdrawal rejected and funds returned.", "warn");
        renderAll();
      }

      if (action === "complete-dep") {
        const ok = await AC.confirmDialog({
          title: "Mark deposit as paid?",
          message: "Use this after the payment has actually been received (e.g. confirmed in Stripe). The balance will be credited.",
          confirmText: "Credit deposit"
        });
        if (!ok) return;
        AC.completeDeposit(id);
        AC.toast("Deposit credited to investor.");
        renderAll();
      }
    });

    /* ---------- run interest for everyone ---------- */
    $("#runAllBtn").addEventListener("click", async () => {
      const ok = await AC.confirmDialog({
        title: "Accrue interest for all investors?",
        message: "This advances each investor's schedule and credits any full months that are due.",
        confirmText: "Run accrual"
      });
      if (!ok) return;
      AC.accrueAll();
      AC.toast("Interest accrual complete.");
      renderAll();
    });

    $("#resetDemoBtn").addEventListener("click", async () => {
      const ok = await AC.confirmDialog({
        title: "Reset demo data?",
        message: "This deletes all accounts and transactions from this browser and restores the sample data. You will be signed out.",
        confirmText: "Reset everything",
        danger: true
      });
      if (!ok) return;
      AC.resetDB();
      location.href = "index.html";
    });

    /* ---------- settings ---------- */
    $("#settingsForm").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const rate = Number($("#setRate").value);
      const lockedRate = Number($("#setLockedRate").value);
      const starterRate = Number($("#setStarterRate").value);
      const starter7Rate = Number($("#setStarter7Rate").value);
      const growth5Rate = Number($("#setGrowth5Rate").value);
      const growthRate = Number($("#setGrowthRate").value);
      const starterMin = Math.max(0, Number($("#setStarterMin").value) || 0);
      const starterMax = Math.max(0.01, Number($("#setStarterMax").value) || 0);
      const growthMin = Math.max(0, Number($("#setGrowthMin").value) || 0);
      const growthMax = Math.max(0.01, Number($("#setGrowthMax").value) || 0);
      const lockDays = Number($("#setLockDays").value);
      if (!(rate >= 0 && rate <= 25)) return AC.toast("Flexible monthly rate must be between 0 and 25%.", "error");
      if (!(lockedRate >= 0 && lockedRate <= 25)) return AC.toast("Locked monthly rate must be between 0 and 25%.", "error");
      if (!(starterRate >= 0 && starterRate <= 25)) return AC.toast("Starter 5% monthly rate must be between 0 and 25%.", "error");
      if (!(starter7Rate >= 0 && starter7Rate <= 25)) return AC.toast("Starter 7% monthly rate must be between 0 and 25%.", "error");
      if (!(growth5Rate >= 0 && growth5Rate <= 25)) return AC.toast("Growth 5% monthly rate must be between 0 and 25%.", "error");
      if (!(growthRate >= 0 && growthRate <= 25)) return AC.toast("Growth 7% monthly rate must be between 0 and 25%.", "error");
      if (!(lockDays >= 1 && lockDays <= 3650)) return AC.toast("Lock-in period must be between 1 and 3650 days.", "error");
      if (starterMin >= starterMax) return AC.toast("Starter minimum must be lower than the maximum.", "error");
      if (growthMin >= growthMax) return AC.toast("Growth minimum must be lower than the maximum.", "error");
      AC.setConfig({
        brand: $("#setBrand").value.trim() || "New Fintech Brand",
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
        minDeposit: Math.max(0, Number($("#setMinDep").value) || 0),
        minWithdraw: Math.max(0, Number($("#setMinWd").value) || 0),
        maxDeposit: Math.max(1, Number($("#setMaxDep").value) || 10824.85),
        currency: "USDT",
        paymentMode: $("#setPayMode").value,
        stripeLink: $("#setStripe").value.trim(),
        supportEmail: $("#setEmail").value.trim()
      });
      AC.toast("Settings saved. Reloading…");
      setTimeout(() => location.reload(), 650);
    });

    renderAll();
  });
})();
