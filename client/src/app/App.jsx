import { useEffect } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppProvider } from "../context/AppContext.jsx";
import { useApp } from "../context/useApp.js";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import ScrollToTop, { RequireAdmin, RequireAuth } from "../components/Guards.jsx";
import { ConfirmHost, ToastHost } from "../components/feedback/FeedbackHost.jsx";
import Spinner from "../components/ui/Spinner.jsx";
import LandingPage from "../features/landing/LandingPage.jsx";
import PlansPage from "../features/plans/PlansPage.jsx";
import LoginPage from "../features/auth/LoginPage.jsx";
import DashboardPage from "../features/dashboard/DashboardPage.jsx";
import WalletPage from "../features/wallet/WalletPage.jsx";
import DepositPage from "../features/deposits/DepositPage.jsx";
import WithdrawPage from "../features/withdrawals/WithdrawPage.jsx";
import TransactionsPage from "../features/transactions/TransactionsPage.jsx";
import CalculatorPage from "../features/calculator/CalculatorPage.jsx";
import AdminPage from "../features/admin/AdminPage.jsx";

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

  if (!ready) return <Spinner label="Loading demo…" />;

  return (
    <>
      <ScrollToTop />
      <DocumentTitle />
      <Header />
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/calculator" element={<CalculatorPage />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/deposit"
            element={
              <RequireAuth>
                <DepositPage />
              </RequireAuth>
            }
          />
          <Route
            path="/withdraw"
            element={
              <RequireAuth>
                <WithdrawPage />
              </RequireAuth>
            }
          />
          <Route
            path="/transactions"
            element={
              <RequireAuth>
                <TransactionsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminPage />
              </RequireAdmin>
            }
          />
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </ErrorBoundary>
      <Footer />
      <ToastHost />
      <ConfirmHost />
    </>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false
    }
  }
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <AppProvider>
          <Shell />
        </AppProvider>
      </HashRouter>
    </QueryClientProvider>
  );
}
