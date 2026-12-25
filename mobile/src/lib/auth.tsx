import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { mobileApi } from "./api";
import type { Cart, User } from "./types";

const TOKEN_KEY = "twiggy_genie_jwt";

interface AuthContextValue {
  token: string | null;
  user: User | null;
  cart: Cart | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (payload: {
    email: string;
    password: string;
    full_name: string;
    city: string;
  }) => Promise<User>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  setCart: (cart: Cart | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCart = useCallback(async (activeToken: string | null) => {
    if (!activeToken) {
      setCart(null);
      return;
    }
    try {
      setCart(await mobileApi.getCart(activeToken));
    } catch {
      // Keep UI responsive on transient failures.
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await SecureStore.getItemAsync(TOKEN_KEY);
        if (stored && active) {
          const me = await mobileApi.me(stored);
          if (!active) return;
          setToken(stored);
          setUser(me);
          await loadCart(stored);
        }
      } catch {
        await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCart]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await mobileApi.login(email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      await loadCart(res.access_token);
      return res.user;
    },
    [loadCart]
  );

  const signUp = useCallback(
    async (payload: { email: string; password: string; full_name: string; city: string }) => {
      const res = await mobileApi.register(payload);
      await SecureStore.setItemAsync(TOKEN_KEY, res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      await loadCart(res.access_token);
      return res.user;
    },
    [loadCart]
  );

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setCart(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    setUser(await mobileApi.me(token));
  }, [token]);

  const refreshCart = useCallback(() => loadCart(token), [token, loadCart]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        cart,
        loading,
        signIn,
        signUp,
        signOut,
        refreshUser,
        refreshCart,
        setCart,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
