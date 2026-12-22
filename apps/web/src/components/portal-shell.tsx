"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  School,
  Users,
  UserCheck,
  BarChart3,
  Bell,
  X,
} from "lucide-react";
import type { RoleName } from "@hces/shared";
import { getPortalHome, useAuth } from "@/components/providers";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<RoleName, NavItem[]> = {
  PRINCIPAL: [
    { label: "Dashboard", href: "/principal", icon: LayoutDashboard },
    { label: "Students", href: "/principal/students", icon: Users },
    { label: "Teachers", href: "/principal/teachers", icon: UserCheck },
    { label: "Classes & Years", href: "/principal/academics", icon: School },
    { label: "Subjects", href: "/principal/subjects", icon: BookOpen },
    { label: "Assignments", href: "/principal/assignments", icon: ClipboardList },
    { label: "Reports", href: "/principal/reports", icon: BarChart3 },
  ],
  TEACHER: [
    { label: "Dashboard", href: "/teacher", icon: LayoutDashboard },
    { label: "My Subjects", href: "/teacher/subjects", icon: BookOpen },
    { label: "Assignments", href: "/teacher/assignments", icon: ClipboardList },
  ],
  STUDENT: [
    { label: "Dashboard", href: "/student", icon: LayoutDashboard },
    { label: "My Assignments", href: "/student/assignments", icon: ClipboardList },
    {label:"Notifications",href:"/student/notifications",icon:Bell},
  ],
};

export function PortalShell({
  allowedRole,
  title,
  children,
}: {
  allowedRole: RoleName;
  title: string;
  children: React.ReactNode;
}) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== allowedRole) {
      router.replace(getPortalHome(user.role));
    }
  }, [user, isLoading, allowedRole, router]);

  if (isLoading || !user || user.role !== allowedRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#142B4A] border-t-transparent" />
      </div>
    );
  }

  const navItems = NAV_BY_ROLE[allowedRole];

  const sidebar = (
    <div className="flex h-full overflow-y-auto flex-col bg-[#142B4A] text-white">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#059669] text-white">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">Holy Crescent</p>
          <p className="truncate text-[11px] text-sky-200">English School • Ramanagara</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== `/${allowedRole.toLowerCase()}` && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              aria-current={active ? "page" : undefined}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-white/15 text-white ring-1 ring-white/10 border-l-4 border-emerald-400"
                  : "text-slate-200 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 rounded-lg bg-white/10 p-3">
          <p className="truncate text-sm font-semibold">{user.displayName}</p>
          <p className="truncate text-xs text-sky-200">{user.email}</p>
          <Badge className="mt-2 border-white/20 bg-white/15 text-[10px] text-white">
            {user.role}
          </Badge>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Dismiss navigation"
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-md p-1 text-white/80 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      {/* Main Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              className="hidden text-sm capitalize text-slate-500 md:block"
              href={getPortalHome(user.role)}
            >
              {user.role.toLowerCase()} /
            </Link>
            <h1 className="truncate text-lg font-bold text-[#142B4A]">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={`/${allowedRole.toLowerCase()}/notifications`}
              className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
            </Link>
            <details className="relative">
              <summary className="flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-1 pr-2 text-sm font-semibold">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#142B4A] text-white">
                  {user.displayName[0]}
                </span>
                <span className="hidden sm:block">{user.displayName}</span>⌄
              </summary>
              <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
                <strong>{user.displayName}</strong>
                <p className="mb-3 truncate text-xs">{user.email}</p>
                <button type="button" className="text-sm text-emerald-800" onClick={logout}>
                  Sign out
                </button>
              </div>
            </details>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>
        {allowedRole === "STUDENT" && (
          <nav
            aria-label="Student shortcuts"
            className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-slate-200 bg-white py-2 lg:hidden"
          >
            {navItems.map(({ icon: Icon, href, label }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex flex-col items-center gap-1 p-1 text-xs font-medium",
                  pathname === href ? "text-emerald-700" : "text-slate-600",
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
