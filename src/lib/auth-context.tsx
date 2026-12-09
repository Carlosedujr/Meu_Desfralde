"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { auth } from "./db";
import type { AuthSession, Role } from "./types";

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthSession>;
  signUp: (input: {
    email: string;
    password: string;
    full_name: string;
    role: Role;
  }) => Promise<AuthSession>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const s = await auth.getSession();
    setSession(s);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const s = await auth.getSession();
      if (mounted) {
        setSession(s);
        setLoading(false);
      }
    })();
    const unsub = auth.onAuthChange((s) => {
      if (!mounted) return;
      setSession(s);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      loading,
      signIn: async (email, password) => {
        const s = await auth.signIn(email, password);
        setSession(s);
        return s;
      },
      signUp: async (input) => {
        const s = await auth.signUp(input);
        setSession(s);
        return s;
      },
      signOut: async () => {
        await auth.signOut();
        setSession(null);
      },
      refresh,
    }),
    [session, loading, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
