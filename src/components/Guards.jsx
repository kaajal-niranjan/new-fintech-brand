import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";

function Blocker({ title }) {
  return (
    <main className="app">
      <div className="container">
        <div className="card" style={{ maxWidth: 560, margin: "40px auto", textAlign: "center" }}>
          <h2 style={{ marginBottom: 8 }}>{title}</h2>
          <p className="muted" style={{ marginBottom: 18 }}>
            This part of the demo needs a signed-in account.
          </p>
          <a className="btn btn-primary" href="#/login">
            Go to sign in
          </a>
        </div>
      </div>
    </main>
  );
}

export function RequireAuth({ children }) {
  const { ready, user } = useApp();
  const location = useLocation();
  if (!ready) return null;
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return children;
}

export function RequireAdmin({ children }) {
  const { ready, user } = useApp();
  if (!ready) return null;
  if (!user) return <Navigate to="/login?next=%2Fadmin" replace />;
  if (user.role !== "admin") return <Blocker title="Administrators only" />;
  return children;
}

export default function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}
