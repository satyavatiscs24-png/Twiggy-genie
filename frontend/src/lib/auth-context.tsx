"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Cart, User } from "@/types/api";

const TOKEN_STORAGE_KEY = "twiggy_genie_access_token";

interface AppContextValue {
  token: string | null;
  user: User | null;
  cart: Cart | null;
  authLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    city?: string | null;
  }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<User | null>;
  refreshCart: () => Promise<Cart | null>;
  setCartState: (next: Cart | null) => void;
  addToCart: (
    dishId: string,
    quantity?: number,
    options?: {
      overrideAllergenWarning?: boolean;
      replaceExistingRestaurant?: boolean;
    }
  ) => Promise<Cart>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const persistToken = useCallback((next: string | null) => {
    setToken(next);
    if (typeof window !== "undefined") {
      if (next) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, next);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  }, []);

  const refreshCartWithToken = useCallback(async (activeToken: string | null) => {
    if (!activeToken) {
      setCart(null);
      return null;
    }
    try {
      const nextCart = await api.getCart(activeToken);
      setCart(nextCart);
      return nextCart;
    } catch {
      return null;
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return null;
    try {
      const me = await api.me(token);
      setUser(me);
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        persistToken(null);
        setUser(null);
        setCart(null);
      }
      return null;
    }
  }, [token, persistToken]);

  const refreshCart = useCallback(
    () => refreshCartWithToken(token),
    [token, refreshCartWithToken]
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      const stored =
        typeof window !== "undefined"
          ? window.localStorage.getItem(TOKEN_STORAGE_KEY)
          : null;
      if (!stored) {
        if (active) setAuthLoading(false);
        return;
      }
      try {
        const me = await api.me(stored);
        if (!active) return;
        setToken(stored);
        setUser(me);
        await refreshCartWithToken(stored);
      } catch {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        }
        if (active) {
          setToken(null);
          setUser(null);
          setCart(null);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [refreshCartWithToken]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password });
      persistToken(res.access_token);
      setUser(res.user);
      await refreshCartWithToken(res.access_token);
      return res.user;
    },
    [persistToken, refreshCartWithToken]
  );

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      full_name: string;
      city?: string | null;
    }) => {
      const res = await api.register(payload);
      persistToken(res.access_token);
      setUser(res.user);
      await refreshCartWithToken(res.access_token);
      return res.user;
    },
    [persistToken, refreshCartWithToken]
  );

  const logout = useCallback(() => {
    persistToken(null);
    setUser(null);
    setCart(null);
  }, [persistToken]);

  const addToCart = useCallback(
    async (
      dishId: string,
      quantity = 1,
      options?: {
        overrideAllergenWarning?: boolean;
        replaceExistingRestaurant?: boolean;
      }
    ) => {
      if (!token) {
        throw new ApiError(401, "UNAUTHORIZED", "Please sign in to add items to your cart.");
      }
      const nextCart = await api.addToCart(token, {
        dish_id: dishId,
        quantity,
        override_allergen_warning: options?.overrideAllergenWarning ?? false,
        replace_existing_restaurant: options?.replaceExistingRestaurant ?? false,
      });
      setCart(nextCart);
      return nextCart;
    },
    [token]
  );

  return (
    <AppContext.Provider
      value={{
        token,
        user,
        cart,
        authLoading,
        login,
        register,
        logout,
        refreshUser,
        refreshCart,
        setCartState: setCart,
        addToCart,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used within AppProvider");
  }
  return ctx;
}
