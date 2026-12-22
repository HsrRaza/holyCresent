"use client";

import React, { createContext, useContext, useState } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "sonner";
import type { AuthUser, RoleName } from "@hces/shared";
import { apiFetch } from "@/lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  refetchUser: () => Promise<unknown>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProviderInner({ children }: { children: React.ReactNode }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        const res = await apiFetch<{ user: AuthUser }>("/auth/me");
        return res.user;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60 * 1000,
  });

  const logout = async () => {
    await apiFetch("/auth/logout", { method: "POST" });
    await refetch();
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider
      value={{
        user: data ?? null,
        isLoading,
        refetchUser: refetch,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside Providers");
  }
  return ctx;
}

export function getPortalHome(role: RoleName): string {
  switch (role) {
    case "PRINCIPAL":
      return "/principal";
    case "TEACHER":
      return "/teacher";
    case "STUDENT":
      return "/student";
  }
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: true,
            throwOnError: (_error, query) => query.state.data === undefined,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProviderInner>
        {children}
        <Toaster position="top-right" richColors closeButton />
      </AuthProviderInner>
    </QueryClientProvider>
  );
}
