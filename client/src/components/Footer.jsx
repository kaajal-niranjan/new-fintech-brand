import { Link, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/useApp.js";
import { pct } from "../lib/format.js";
import Icon from "./Icon.jsx";

export default function Footer() {
  const { config, rate } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const rateText = `₹${Number(rate.rate).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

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
            }, 120);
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

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="brand" to="/">
              <span className="brand-mark">
                <Icon name="logo" />
              </span>
              <span>{config.brand}</span>
              <small>DEMO</small>
            </Link>
            <p>
              A proposed six-plan USDT fintech prototype. Compare {pct(config.monthlyRatePct)} flexible,{" "}
              {pct(config.lockedRatePct)} 1-year locked, and capped Starter/Growth plans at 5% or 7%, day by day —
              all simulated on this demo server.
            </p>
          </div>
          <div>
            <h4>Platform</h4>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/plans">Plans</Link>
            <Link to="/wallet">Wallet</Link>
            <Link to="/deposit">Deposit</Link>
            <Link to="/withdraw">Withdraw</Link>
            <Link to="/transactions">Activity</Link>
          </div>
          <div>
            <h4>Learn</h4>
            {sectionLink("how", "How it works")}
            <Link to="/calculator">Day-wise calculator</Link>
            {sectionLink("faq", "FAQ")}
            <Link to="/login">Account</Link>
          </div>
          <div>
            <h4>Support</h4>
            <a href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a>
            <Link to="/admin">Admin panel</Link>
            {sectionLink("disclosure", "Risk disclosure")}
          </div>
        </div>
        <div className="disclosure" id="disclosure">
          <strong>Important:</strong> {config.brand} is a software demonstration. It is not a bank, broker, fund or
          licensed financial services provider, and it does not accept real money. Any balances, deposits,
          withdrawals and returns shown are simulated and stored in the demo server database for this application.
          The proposed terms shown here — {pct(config.monthlyRatePct)} per month with no lock-in and{" "}
          {pct(config.lockedRatePct)} per month with a {Number(config.lockPeriodDays) || 365}-day lock-in — are
          illustrative commercial proposals, not live deposit products. They remain disabled in a real launch until
          the required regulatory approvals, partner agreements and legal disclosures are in place. Fixed returns of
          this kind are not typical of regulated investments and must not be presented as guaranteed. Nothing here is
          financial, tax or legal advice.
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {config.brand} — demo build. All figures in USDT at {rateText}/USDT and
            simulated.
          </span>
          <span>Built with React, Express &amp; SQLite.</span>
        </div>
      </div>
    </footer>
  );
}
