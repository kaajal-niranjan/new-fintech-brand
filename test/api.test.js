import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../server/src/app.js";
import { ensureSeed, DEMO_ACCOUNTS } from "../server/src/db/seed.js";

const app = createApp();
const investor = request.agent(app);
const admin = request.agent(app);

const PASSWORD = DEMO_ACCOUNTS.investor.password;
const ADMIN_PASSWORD = DEMO_ACCOUNTS.admin.password;
const PAYOUT = {
  name: "Jordan Lee",
  mobile: "9876502244",
  bank: "State Bank of India",
  account: "123456789012",
  ifsc: "SBIN0001234"
};

let investorCsrf = null;
let adminCsrf = null;
let investorUser = null;
let firstWithdrawal = null;

const auth = (agent, csrf) => ({ "x-csrf-token": csrf });

beforeAll(async () => {
  await ensureSeed({ force: true });
});

describe("API security and money flow", () => {
  it("serves the public configuration", async () => {
    const res = await request(app).get("/api/config").expect(200);
    expect(res.body.data.brand).toBe("New Fintech Brand");
    expect(res.body.data.starterMinCents).toBe(10000);
    expect(res.body.data.starterMaxCents).toBe(50000);
    expect(res.body.data).not.toHaveProperty("stripeLinkSecret");
  });

  it("rejects unauthenticated transaction access", async () => {
    await request(app).get("/api/transactions").expect(401);
  });

  it("signs in the seeded investor and returns a CSRF token", async () => {
    const res = await investor
      .post("/api/auth/login")
      .send({ email: DEMO_ACCOUNTS.investor.email, password: PASSWORD })
      .expect(200);

    investorCsrf = res.body.data.csrfToken;
    investorUser = res.body.data.user;
    expect(investorUser.role).toBe("user");
    expect(investorUser.walletBalanceCents).toBe(0);
    expect(investorCsrf).toMatch(/^[A-Za-z0-9_-]{32,}$/);
  });

  it("returns the current session without exposing the password hash", async () => {
    const res = await investor.get("/api/auth/session").expect(200);
    expect(res.body.data.user.email).toBe(DEMO_ACCOUNTS.investor.email);
    expect(res.body.data.user).not.toHaveProperty("passwordHash");
    expect(res.body.data.csrfToken).toBe(investorCsrf);
  });

  it("rejects state-changing requests without the CSRF header", async () => {
    await investor.post("/api/wallet/topups").send({ amountCents: 108249, method: "credit" }).expect(403);
  });

  it("deducts the 2% credit-card service charge on wallet top-ups", async () => {
    const res = await investor
      .post("/api/wallet/topups")
      .set(auth(investor, investorCsrf))
      .send({ amountCents: 108249, method: "credit" })
      .expect(201);

    expect(res.body.data.feeCents).toBe(2165);
    expect(res.body.data.creditCents).toBe(106084);
    expect(res.body.data.user.walletBalanceCents).toBe(106084);
    expect(res.body.data.transaction.type).toBe("wallet_topup");
  });

  it("moves wallet funds into a plan", async () => {
    const res = await investor
      .post("/api/wallet/transfers")
      .set(auth(investor, investorCsrf))
      .send({ amountCents: 106084, plan: "flex" })
      .expect(201);

    expect(res.body.data.user.walletBalanceCents).toBe(0);
    expect(res.body.data.transaction.plan).toBe("flex");
    investorUser = res.body.data.user;
  });

  it("enforces the Starter deposit band", async () => {
    const res = await investor
      .post("/api/deposits")
      .set(auth(investor, investorCsrf))
      .send({ amountCents: 60000, plan: "starter", method: "demo" })
      .expect(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
  });

  it("credits a demo deposit and applies its plan", async () => {
    const res = await investor
      .post("/api/deposits")
      .set(auth(investor, investorCsrf))
      .send({ amountCents: 50000, plan: "starter", method: "demo" })
      .expect(201);

    expect(res.body.data.creditedCents).toBe(50000);
    expect(res.body.data.user.plan).toBe("starter");
    expect(res.body.data.transaction.status).toBe("completed");
    investorUser = res.body.data.user;
  });

  it("places a withdrawal on hold and debits the balance", async () => {
    const before = investorUser.balanceCents;
    const res = await investor
      .post("/api/withdrawals")
      .set(auth(investor, investorCsrf))
      .send({ amountCents: 10000, payout: PAYOUT })
      .expect(201);

    expect(res.body.data.transaction.status).toBe("pending");
    expect(res.body.data.transaction.payout.bank).toBe("State Bank of India");
    expect(res.body.data.user.balanceCents).toBe(before - 10000);
    investorUser = res.body.data.user;
    firstWithdrawal = res.body.data.transaction;
  });

  it("lists the investor's own ledger and summary", async () => {
    const res = await investor.get("/api/transactions?limit=50").expect(200);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    expect(res.body.data.summary.count).toBeGreaterThan(0);
    expect(res.body.data.summary.totalInCents).toBeGreaterThan(0);
  });

  it("blocks admin endpoints for regular investors", async () => {
    await investor.get("/api/admin/overview").expect(403);
  });

  it("signs in the seeded administrator", async () => {
    const res = await admin
      .post("/api/auth/login")
      .send({ email: DEMO_ACCOUNTS.admin.email, password: ADMIN_PASSWORD })
      .expect(200);
    adminCsrf = res.body.data.csrfToken;
    expect(res.body.data.user.role).toBe("admin");
  });

  it("shows pending withdrawals in the admin overview", async () => {
    const res = await admin.get("/api/admin/overview").expect(200);
    const pending = res.body.data.withdrawals.find((tx) => tx.id === firstWithdrawal.id);
    expect(pending).toBeTruthy();
    expect(pending.status).toBe("pending");
    expect(res.body.data.stats.investors).toBeGreaterThan(0);
  });

  it("approves a pending withdrawal", async () => {
    const res = await admin
      .post(`/api/admin/withdrawals/${firstWithdrawal.id}/approve`)
      .set(auth(admin, adminCsrf))
      .expect(200);
    expect(res.body.data.transaction.status).toBe("completed");
  });

  it("refunds a rejected withdrawal to the investor", async () => {
    const created = await investor
      .post("/api/withdrawals")
      .set(auth(investor, investorCsrf))
      .send({ amountCents: 5000, payout: PAYOUT })
      .expect(201);
    const heldBalance = created.body.data.user.balanceCents;

    const rejected = await admin
      .post(`/api/admin/withdrawals/${created.body.data.transaction.id}/reject`)
      .set(auth(admin, adminCsrf))
      .expect(200);

    expect(rejected.body.data.transaction.status).toBe("rejected");
    expect(rejected.body.data.user.balanceCents).toBe(heldBalance + 5000);
  });

  it("credits interest through the admin endpoint", async () => {
    const res = await admin
      .post(`/api/admin/users/${investorUser.id}/interest`)
      .set(auth(admin, adminCsrf))
      .expect(201);
    expect(res.body.data.creditedCents).toBeGreaterThan(0);
  });

  it("applies a manual balance adjustment", async () => {
    const overview = await admin.get("/api/admin/overview").expect(200);
    const before = overview.body.data.users.find((user) => user.id === investorUser.id).balanceCents;

    const res = await admin
      .post(`/api/admin/users/${investorUser.id}/adjustments`)
      .set(auth(admin, adminCsrf))
      .send({ deltaCents: 2500, note: "Test adjustment" })
      .expect(201);

    expect(res.body.data.user.balanceCents).toBe(before + 2500);
  });

  it("updates platform settings and exposes them publicly", async () => {
    const res = await admin
      .patch("/api/admin/config")
      .set(auth(admin, adminCsrf))
      .send({ brand: "Test Brand" })
      .expect(200);
    expect(res.body.data.config.brand).toBe("Test Brand");

    const publicConfig = await request(app).get("/api/config").expect(200);
    expect(publicConfig.body.data.brand).toBe("Test Brand");

    await admin
      .patch("/api/admin/config")
      .set(auth(admin, adminCsrf))
      .send({ brand: "New Fintech Brand" })
      .expect(200);
  });

  it("suspends an investor, invalidates the session, then reactivates them", async () => {
    await admin
      .patch(`/api/admin/users/${investorUser.id}/status`)
      .set(auth(admin, adminCsrf))
      .send({ status: "suspended" })
      .expect(200);

    await investor.get("/api/transactions").expect(401);

    await admin
      .patch(`/api/admin/users/${investorUser.id}/status`)
      .set(auth(admin, adminCsrf))
      .send({ status: "active" })
      .expect(200);
  });

  it("signs out and clears the session", async () => {
    await admin.post("/api/auth/logout").set(auth(admin, adminCsrf)).expect(200);
    await admin.get("/api/transactions").expect(401);
  });
});
