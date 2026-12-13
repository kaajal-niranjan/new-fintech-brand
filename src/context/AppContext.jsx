import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  DEFAULT_CONFIG,
  accrueInterest,
  clearSession,
  currentUser,
  ensureRate,
  ensureSeed,
  getConfig,
  login,
  logout,
  rateInfo,
  refreshRate as fetchFreshRate,
  signup
} from "../lib/core.js";

const AppContext = createContext(null);

// The seed and rate bootstrap is shared across StrictMode's double effect run
// (and any remount) instead of being cancelled with the first effect.
let bootPromise = null;
function bootOnce() {
  if (!bootPromise) {
    bootPromise = (async () => {
      await ensureSeed();
      await ensureRate();
    })().catch((error) => {
      bootPromise = null;
      throw error;
    });
  }
  return bootPromise;
}

export function AppProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [rate, setRate] = useState(rateInfo);
  const [version, setVersion] = useState(0);


  const reload = useCallback((accrue) => {
    let fresh = currentUser();
    if (fresh && fresh.status === "suspended") {
      clearSession();
      fresh = null;
    }
    if (accrue && fresh) {
      accrueInterest(fresh);
      fresh = currentUser();
    }
    setUser(fresh);
    setConfig(getConfig());
    setRate(rateInfo());
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await bootOnce();
        if (cancelled) return;
        let fresh = currentUser();
        if (fresh && fresh.status === "suspended") {
          clearSession();
          fresh = null;
        }
        if (fresh) {
          accrueInterest(fresh);
          fresh = currentUser();
        }
        setUser(fresh);
        setConfig(getConfig());
        setRate(rateInfo());
      } catch (error) {
        console.error("Init failed:", error);
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(() => reload(false), [reload]);

  const signIn = useCallback(
    async (email, password) => {
      const nextUser = await login(email, password);
      reload(false);
      return nextUser;
    },
    [reload]
  );

  const register = useCallback(
    async (data) => {
      const nextUser = await signup(data);
      reload(false);
      return nextUser;
    },
    [reload]
  );

  const signOut = useCallback(() => {
    logout();
    reload(false);
  }, [reload]);

  const refreshRate = useCallback(async (force = true) => {
    try {
      await fetchFreshRate(force);
    } finally {
      setRate(rateInfo());
    }
  }, []);

  const value = {
    ready,
    user,
    config,
    rate,
    version,
    refresh,
    signIn,
    register,
    signOut,
    refreshRate
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
