import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/useApp.js";
import { initials, rateMetaText } from "../lib/format.js";
import { toast } from "../ui/feedback.js";
import Icon from "./Icon.jsx";

function formatRate(rate) {
  return `₹${Number(rate).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export default function Header() {
  const { user, config, rate, refreshRate, signOut } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [rateBusy, setRateBusy] = useState(false);
  const menuRef = useRef(null);
  const page = location.pathname === "/" ? "/" : location.pathname;

  useEffect(() => {
    setDropdownOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setDropdownOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setDropdownOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  function navLink(to, label, active) {
    return (
      <Link to={to} className={active ? "active" : ""}>
        {label}
      </Link>
    );
  }

  function sectionLink(id, label) {
    return (
      <a
        href={`#${id}`}
        onClick={(event) => {
          event.preventDefault();
          if (location.pathname !== "/") {
            navigate("/");
            window.setTimeout(() => {
              const element = document.getElementById(id);
              if (element) element.scrollIntoView({ behavior: "smooth" });
            }, 80);
          } else {
            const element = document.getElementById(id);
            if (element) element.scrollIntoView({ behavior: "smooth" });
          }
        }}
      >
        {label}
      </a>
    );
  }

  async function onRefreshRate(event) {
    event.preventDefault();
    if (rateBusy) return;
    setRateBusy(true);
    try {
      await refreshRate(true);
      toast("Live USDT/INR rate updated.");
    } catch {
      toast("Could not fetch the live rate. Showing the last known rate.", "warn");
    } finally {
      setRateBusy(false);
    }
  }

  async function onSignOut() {
    try {
      await signOut();
    } catch {
      // The session is cleared locally even if the request failed.
    }
    navigate("/");
  }

  const publicLinks = (
    <>
      {navLink("/", "Home", page === "/")}
      {navLink("/plans", "Plans", page === "/plans")}
      {navLink("/calculator", "Calculator", page === "/calculator")}
      {navLink("/wallet", "Wallet", page === "/wallet")}
      {sectionLink("how", "How it works")}
      {sectionLink("faq", "FAQ")}
    </>
  );

  const appLinks = (
    <>
      {navLink("/dashboard", "Dashboard", page === "/dashboard")}
      {navLink("/plans", "Plans", page === "/plans")}
      {navLink("/wallet", "Wallet", page === "/wallet")}
      {navLink("/deposit", "Deposit", page === "/deposit")}
      {navLink("/withdraw", "Withdraw", page === "/withdraw")}
      {navLink("/transactions", "Activity", page === "/transactions")}
    </>
  );

  const adminLinks = (
    <>
      {navLink("/admin", "Admin console", page === "/admin")}
      {navLink("/transactions", "Activity", page === "/transactions")}
    </>
  );

  const isAdmin = user?.role === "admin";
  const mainLinks = user ? (isAdmin ? adminLinks : appLinks) : publicLinks;

  return (
    <>
      <div className="demo-bar">
        <strong>Demo environment</strong> — balances are in USDT. Live rate:{" "}
        <b>1 USDT = {formatRate(rate.rate)}</b>{" "}
        <span className="rate-meta">{rateMetaText(rate)}</span> ·{" "}
        <a href="#" className="rate-refresh" onClick={onRefreshRate}>
          {rateBusy ? "Updating…" : "Refresh"}
        </a>
        . Payments and returns are simulated; not a real financial product.
      </div>
      <header className="site-header">
        <div className={`container nav${mobileOpen ? " mobile-open" : ""}`} id="mainNav">
          <Link className="brand" to="/">
            <span className="brand-mark">
              <Icon name="logo" />
            </span>
            <span>{config.brand}</span>
            <small>DEMO</small>
          </Link>
          <nav className="nav-links">{mainLinks}</nav>
          <div className="nav-actions">
            {user ? (
              <div className="user-menu" ref={menuRef}>
                <button
                  className="user-chip"
                  id="userChip"
                  aria-haspopup="true"
                  aria-expanded={dropdownOpen ? "true" : "false"}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setDropdownOpen((open) => !open);
                  }}
                >
                  <span className="avatar">{initials(user.name)}</span>
                  <span className="who">
                    <b>{user.name.split(" ")[0]}</b>
                    <span>{user.role === "admin" ? "Administrator" : "Investor"}</span>
                  </span>
                </button>
                <div className={`dropdown${dropdownOpen ? " open" : ""}`} id="userDropdown">
                  {isAdmin ? (
                    <>
                      <Link to="/admin">
                        <Icon name="admin" /> Admin console
                      </Link>
                      <Link to="/transactions">
                        <Icon name="activity" /> Activity
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link to="/dashboard">
                        <Icon name="grid" /> Dashboard
                      </Link>
                      <Link to="/plans">
                        <Icon name="logo" /> Plans
                      </Link>
                      <Link to="/wallet">
                        <Icon name="wallet" /> Wallet
                      </Link>
                      <Link to="/deposit">
                        <Icon name="deposit" /> Deposit funds
                      </Link>
                      <Link to="/withdraw">
                        <Icon name="withdraw" /> Withdraw
                      </Link>
                    </>
                  )}
                  <div className="sep" />
                  <button className="danger" type="button" onClick={onSignOut}>
                    <Icon name="logout" /> Sign out
                  </button>
                </div>
              </div>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link to="/login?mode=signup" className="btn btn-primary btn-sm">
                  Create account
                </Link>
              </>
            )}
          </div>
          <button
            className="nav-toggle"
            id="navToggle"
            aria-label="Toggle menu"
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
          >
            ☰
          </button>
        </div>
      </header>
    </>
  );
}
