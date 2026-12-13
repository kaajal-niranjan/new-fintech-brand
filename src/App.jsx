import { useEffect } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { AppProvider, useApp } from "./context/AppContext.jsx";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import ScrollToTop, { RequireAdmin, RequireAuth } from "./components/Guards.jsx";
import { ConfirmHost, ToastStack } from "./ui/FeedbackHost.jsx";
import Landing from "./pages/Landing.jsx";
import Plans from "./pages/Plans.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Wallet from "./pages/Wallet.jsx";
import Deposit from "./pages/Deposit.jsx";
import Withdraw from "./pages/Withdraw.jsx";
import Transactions from "./pages/Transactions.jsx";
import CalculatorPage from "./pages/Calculator.jsx";
import Admin from "./pages/Admin.jsx";

const TITLES = {
  "/": "New Fintech Brand — six USDT plans at 5% and 7% (Demo)",
  "/plans": "Plans — New Fintech Brand (Demo)",
  "/login": "Sign in — New Fintech Brand (Demo)",
  "/dashboard": "Dashboard — New Fintech Brand (Demo)",
  "/wallet": "Wallet — New Fintech Brand (Demo)",
  "/deposit": "Deposit funds — New Fintech Brand (Demo)",
  "/withdraw": "Withdraw funds — New Fintech Brand (Demo)",
  "/transactions": "Activity — New Fintech Brand (Demo)",
  "/calculator": "Interest calculator — New Fintech Brand (Demo)",
  "/admin": "Admin console — New Fintech Brand (Demo)"
};

function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname] || TITLES["/"];
  }, [pathname]);
  return null;
}

function Shell() {
  const { ready } = useApp();

  if (!ready) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "var(--display, sans-serif)",
          color: "var(--muted, #64748b)",
          gap: 12
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 42,
              height: 42,
              margin: "0 auto 14px",
              borderRadius: 12,
              border: "3px solid rgba(37,99,235,.18)",
              borderTopColor: "#2563eb",
              animation: "nfb-spin .8s linear infinite"
            }}
          />
          Loading demo…
        </div>
        <style>{`@keyframes nfb-spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  return (
    <>
      <ScrollToTop />
      <DocumentTitle />
      <Header />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/plans" element={<Plans />} />
        <Route path="/login" element={<Login />} />
        <Route path="/calculator" element={<CalculatorPage />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/wallet"
          element={<Wallet />}
        />
        <Route
          path="/deposit"
          element={
            <RequireAuth>
              <Deposit />
            </RequireAuth>
          }
        />
        <Route
          path="/withdraw"
          element={
            <RequireAuth>
              <Withdraw />
            </RequireAuth>
          }
        />
        <Route
          path="/transactions"
          element={
            <RequireAuth>
              <Transactions />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <Admin />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<Landing />} />
      </Routes>
      <Footer />
      <ToastStack />
      <ConfirmHost />
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Shell />
      </AppProvider>
    </HashRouter>
  );
}
