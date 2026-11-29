"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getPortalHome, useAuth } from "@/components/providers";

export default function HomePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (user) {
      router.replace(getPortalHome(user.role));
    } else {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafafa]">
      <div className="flex flex-col items-center gap-3 text-slate-600">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1e4356] border-t-transparent" />
        <p className="text-sm font-medium">Loading Holy Crescent Portal...</p>
      </div>
    </div>
  );
}
