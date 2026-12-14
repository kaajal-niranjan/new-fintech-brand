import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, setCsrfToken } from "../api/client.js";
import { DEFAULT_CONFIG, FALLBACK_INR_PER_USDT } from "../../../shared/constants.js";
import { AppContext } from "./useApp.js";

export function AppProvider({ children }) {
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const data = await api.session();
      setCsrfToken(data?.csrfToken);
      return data;
    },
    staleTime: 60_000,
    retry: false
  });

  const configQuery = useQuery({
    queryKey: ["config"],
    queryFn: api.config,
    staleTime: 5 * 60_000
  });

  const rateQuery = useQuery({
    queryKey: ["rate"],
    queryFn: () => api.rate(),
    staleTime: 15 * 60_000,
    retry: 0
  });

  const config = configQuery.data || DEFAULT_CONFIG;
  const rate = useMemo(
    () =>
      rateQuery.data || {
        rate: FALLBACK_INR_PER_USDT,
        at: null,
        source: "reference rate"
      },
    [rateQuery.data]
  );
  const user = sessionQuery.data?.user || null;
  const ready = !sessionQuery.isLoading;

  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["session"] }),
      queryClient.invalidateQueries({ queryKey: ["config"] }),
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
      queryClient.invalidateQueries({ queryKey: ["admin"] })
    ]);
  }, [queryClient]);

  const applySession = useCallback(
    (data) => {
      setCsrfToken(data?.csrfToken);
      queryClient.setQueryData(["session"], data);
    },
    [queryClient]
  );

  const applyUser = useCallback(
    (nextUser) => {
      if (!nextUser) return;
      queryClient.setQueryData(["session"], (current) =>
        current ? { ...current, user: nextUser } : { user: nextUser, csrfToken: null }
      );
    },
    [queryClient]
  );

  const signIn = useCallback(
    async (email, password) => {
      const data = await api.login({ email, password });
      applySession(data);
      await refresh();
      return data.user;
    },
    [applySession, refresh]
  );

  const register = useCallback(
    async (input) => {
      const data = await api.register(input);
      applySession(data);
      await refresh();
      return data.user;
    },
    [applySession, refresh]
  );

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setCsrfToken(null);
      queryClient.setQueryData(["session"], { user: null, csrfToken: null });
      await refresh();
    }
  }, [queryClient, refresh]);

  const refreshRate = useCallback(
    async (force = true) => {
      if (!force) {
        await queryClient.invalidateQueries({ queryKey: ["rate"] });
        return;
      }
      const next = await api.rate({ refresh: true });
      queryClient.setQueryData(["rate"], next);
    },
    [queryClient]
  );

  const value = useMemo(
    () => ({
      ready,
      user,
      config,
      rate,
      refresh,
      applyUser,
      signIn,
      register,
      signOut,
      refreshRate,
      sessionLoading: sessionQuery.isLoading
    }),
    [
      ready,
      user,
      config,
      rate,
      refresh,
      applyUser,
      signIn,
      register,
      signOut,
      refreshRate,
      sessionQuery.isLoading
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
