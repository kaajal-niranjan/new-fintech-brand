import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { escapeHtml } from "../lib/core.js";
import { toast } from "../ui/feedback.js";

function safeNext(value) {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

export default function Login() {
  const { signIn, register } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const [mode, setMode] = useState(params.get("mode") === "signup" ? "signup" : "login");

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const [suName, setSuName] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suPhone, setSuPhone] = useState("");
  const [suPassword, setSuPassword] = useState("");
  const [signupError, setSignupError] = useState("");
  const [signupBusy, setSignupBusy] = useState(false);

  function dest(user) {
    const next = safeNext(params.get("next"));
    if (next) return next;
    return user.role === "admin" ? "/admin" : "/dashboard";
  }

  async function onLogin(event) {
    event.preventDefault();
    setLoginError("");
    setLoginBusy(true);
    try {
      const user = await signIn(loginEmail, loginPassword);
      toast(`Welcome back, ${escapeHtml(user.name.split(" ")[0])}!`);
      setTimeout(() => navigate(dest(user)), 350);
    } catch (error) {
      setLoginError(error.message);
      setLoginBusy(false);
    }
  }

  async function onSignup(event) {
    event.preventDefault();
    setSignupError("");
    setSignupBusy(true);
    try {
      const user = await register({
        name: suName,
        email: suEmail,
        phone: suPhone,
        password: suPassword
      });
      toast("Account created. Welcome aboard!");
      setTimeout(() => navigate(dest(user)), 350);
    } catch (error) {
      setSignupError(error.message);
      setSignupBusy(false);
    }
  }

  function fillDemo(email, password) {
    setLoginEmail(email);
    setLoginPassword(password);
    setMode("login");
    toast("Demo credentials filled in.", "warn");
  }

  return (
    <main className="auth-wrap">
      <aside className="auth-side">
        <div>
          <Link className="brand" to="/">
            <span className="brand-mark">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 17 10 7l4 6 2-3 4 7"/></svg>
            </span>
            <span>New Fintech Brand</span>
            <small>DEMO</small>
          </Link>
          <h2>
            Six plans.
            <br />
            One clear ledger.
          </h2>
          <p>
            Explore the proposed 5% flexible plan and 7% 1-year locked plan, compare day-wise projections (compound
            on flexible, monthly simple payout on locked), and try simulated withdrawals.
          </p>
          <div className="auth-quote">
            "Every day of interest is visible before you commit — and every balance stays in this browser."
          </div>
        </div>
        <div className="small muted">Demo build · data stays in this browser</div>
      </aside>

      <section className="auth-main">
        <div className="auth-card card card-pad-lg">
          <div className="auth-tabs">
            <button
              type="button"
              id="tabLogin"
              className={mode === "login" ? "active" : ""}
              onClick={() => setMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              id="tabSignup"
              className={mode === "signup" ? "active" : ""}
              onClick={() => setMode("signup")}
            >
              Create account
            </button>
          </div>

          {/* LOGIN */}
          <form
            id="formLogin"
            className={mode === "login" ? "" : "hidden"}
            noValidate
            onSubmit={onLogin}
          >
            <h2 style={{ fontSize: "1.5rem", marginBottom: 4 }}>Welcome back</h2>
            <p className="muted small" style={{ marginBottom: 22 }}>
              Sign in to view your balance and activity.
            </p>

            <div className="field">
              <label htmlFor="loginEmail">Email address</label>
              <input
                id="loginEmail"
                className="input"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
                value={loginEmail}
                onChange={(event) => setLoginEmail(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="loginPassword">Password</label>
              <input
                id="loginPassword"
                className="input"
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                required
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
              />
            </div>
            <div className="error-text" id="loginError">{loginError}</div>
            <button
              className="btn btn-primary btn-block"
              type="submit"
              id="loginBtn"
              style={{ marginTop: 8 }}
              disabled={loginBusy}
            >
              {loginBusy ? "Signing in…" : "Sign in"}
            </button>

            <div className="demo-creds">
              <b>Demo accounts</b>
              <br />
              Investor: <code>investor@newfintechbrand.demo</code> / <code>Investor123!</code>
              <br />
              Admin: <code>admin@newfintechbrand.demo</code> / <code>Admin123!</code>
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => fillDemo("investor@newfintechbrand.demo", "Investor123!")}
                >
                  Use investor
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => fillDemo("admin@newfintechbrand.demo", "Admin123!")}
                >
                  Use admin
                </button>
              </div>
            </div>
          </form>

          {/* SIGNUP */}
          <form
            id="formSignup"
            className={mode === "signup" ? "" : "hidden"}
            noValidate
            onSubmit={onSignup}
          >
            <h2 style={{ fontSize: "1.5rem", marginBottom: 4 }}>Create your account</h2>
            <p className="muted small" style={{ marginBottom: 22 }}>
              Free, instant, and simulated. No card required.
            </p>

            <div className="field">
              <label htmlFor="suName">Full name</label>
              <input
                id="suName"
                className="input"
                type="text"
                placeholder="Jane Cooper"
                autoComplete="name"
                required
                value={suName}
                onChange={(event) => setSuName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="suEmail">Email address</label>
              <input
                id="suEmail"
                className="input"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
                value={suEmail}
                onChange={(event) => setSuEmail(event.target.value)}
              />
            </div>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="suPhone">Phone (optional)</label>
                <input
                  id="suPhone"
                  className="input"
                  type="tel"
                  placeholder="+91 98765 00000"
                  autoComplete="tel"
                  value={suPhone}
                  onChange={(event) => setSuPhone(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="suPassword">Password</label>
                <input
                  id="suPassword"
                  className="input"
                  type="password"
                  placeholder="6+ characters"
                  autoComplete="new-password"
                  required
                  value={suPassword}
                  onChange={(event) => setSuPassword(event.target.value)}
                />
              </div>
            </div>
            <div className="error-text" id="signupError">{signupError}</div>
            <button
              className="btn btn-primary btn-block"
              type="submit"
              id="signupBtn"
              style={{ marginTop: 8 }}
              disabled={signupBusy}
            >
              {signupBusy ? "Creating account…" : "Create account"}
            </button>
            <p className="help" style={{ marginTop: 12 }}>
              By creating an account you acknowledge this is a demo and no real funds or returns are involved.
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
