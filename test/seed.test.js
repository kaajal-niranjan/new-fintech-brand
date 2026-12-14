import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../server/src/app.js";
import { getDb } from "../server/src/db/index.js";
import { DEMO_ACCOUNTS, ensureSeed } from "../server/src/db/seed.js";

const app = createApp();

const countUsers = (email) =>
  getDb().prepare("SELECT COUNT(*) AS count FROM users WHERE email = ?").get(email).count;

describe("demo seeding", () => {
  it("creates both documented accounts", async () => {
    await ensureSeed({ force: true });
    expect(countUsers(DEMO_ACCOUNTS.admin.email)).toBe(1);
    expect(countUsers(DEMO_ACCOUNTS.investor.email)).toBe(1);
  });

  it("does not duplicate accounts or ledger rows on later boots", async () => {
    const before = getDb().prepare("SELECT COUNT(*) AS count FROM transactions").get().count;
    const result = await ensureSeed();
    const after = getDb().prepare("SELECT COUNT(*) AS count FROM transactions").get().count;

    expect(result.seeded).toBe(false);
    expect(countUsers(DEMO_ACCOUNTS.investor.email)).toBe(1);
    expect(after).toBe(before);
  });

  it("repairs a database that only contains the admin account", async () => {
    const db = getDb();
    const investor = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(DEMO_ACCOUNTS.investor.email);
    db.prepare("DELETE FROM users WHERE id = ?").run(investor.id);
    expect(countUsers(DEMO_ACCOUNTS.investor.email)).toBe(0);

    const result = await ensureSeed();
    expect(result.seeded).toBe(true);
    expect(countUsers(DEMO_ACCOUNTS.investor.email)).toBe(1);

    const login = await request(app)
      .post("/api/auth/login")
      .send({
        email: DEMO_ACCOUNTS.investor.email,
        password: DEMO_ACCOUNTS.investor.password
      })
      .expect(200);

    expect(login.body.data.user.email).toBe(DEMO_ACCOUNTS.investor.email);
    expect(login.body.data.user.balanceCents).toBeGreaterThan(0);
  });
});
