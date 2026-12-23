import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { ApiError, UNAUTHORIZED_EVENT, api } from "@/lib/api";

const AuthContext = createContext(null);

/** "I'm preparing for" options, mapped onto the account's track. Hands-on stays a lead form. */
export const PREPARING_FOR = [
  { value: "1st year BDS", track: "bds", bdsYear: 1 },
  { value: "2nd year BDS", track: "bds", bdsYear: 2 },
  { value: "3rd year BDS", track: "bds", bdsYear: 3 },
  { value: "Final year BDS", track: "bds", bdsYear: 4 },
  { value: "NEET MDS / NExT", track: "mds", bdsYear: null },
];

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api.get("/auth/me")).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const setUser = useCallback((user) => queryClient.setQueryData(["me"], user), [queryClient]);

  /** Forget the session locally: no refetch, so a slow in-flight "who am I" can't bring the user back. */
  const signOutLocally = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    queryClient.setQueryData(["me"], null);
  }, [queryClient]);

  /**
   * Store a freshly logged-in user. Drops the previous person's cached data but
   * keeps the "me" query (and its observers) alive, so guards see the new user
   * straight away instead of a cleared cache.
   */
  const signInLocally = useCallback(
    async (user) => {
      await queryClient.cancelQueries();
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      queryClient.setQueryData(["me"], user);
    },
    [queryClient],
  );

  // Any 401 from the API means the session is gone: sign out so the guards redirect to /login.
  useEffect(() => {
    const onUnauthorized = () => {
      if (queryClient.getQueryData(["me"])) signOutLocally();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [queryClient, signOutLocally]);

  const value = useMemo(
    () => ({
      user: me.data ?? null,
      isLoading: me.isLoading,
      isAdmin: me.data?.role === "admin",
      setUser,
      startSignup: (details) => api.post("/auth/signup/start", details),
      verifySignup: async ({ email, code }) => {
        const { user } = await api.post("/auth/signup/verify", { email, code });
        await signInLocally(user);
        return user;
      },
      startLogin: (email) => api.post("/auth/login/start", { email }),
      verifyLogin: async ({ email, code }) => {
        const { user } = await api.post("/auth/login/verify", { email, code });
        await signInLocally(user);
        return user;
      },
      logout: async () => {
        await api.post("/auth/logout").catch(() => {});
        await signOutLocally();
      },
    }),
    [me.data, me.isLoading, setUser, signInLocally, signOutLocally],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

/** Where a user lands after logging in. */
export const homeFor = (user) => (user?.role === "admin" ? "/admin" : "/app");
