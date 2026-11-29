"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { GraduationCap, Lock, Mail, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { loginSchema, type AuthUser, type LoginInput } from "@hces/shared";
import { apiFetch, ApiError } from "@/lib/api";
import { getPortalHome, useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const { user, isLoading, refetchUser } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(getPortalHome(user.role));
    }
  }, [user, isLoading, router]);

  const onSubmit = async (values: LoginInput) => {
    try {
      const res = await apiFetch<{ user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      await refetchUser();
      toast.success(`Welcome back, ${res.user.displayName}`);
      router.replace(getPortalHome(res.user.role));
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to sign in. Please try again.";
      toast.error(msg);
    }
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="flex flex-col justify-between bg-[#1e4356] px-8 py-10 text-white lg:w-[44%] lg:px-14 lg:py-14">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f7160e] text-white shadow-sm">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Holy Crescent English School
              </h1>
              <p className="text-xs text-sky-200">
                CBSE Affiliation No. 831083 • Ramanagara
              </p>
            </div>
          </div>

          <div className="mt-12 space-y-4">
            <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-sky-100">
              “Knowledge is Power”
            </span>
            <h2 className="text-3xl font-bold leading-tight lg:text-4xl">
              Academic Management & Learning Portal
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-slate-200">
              A unified digital workspace for the Principal, Teachers, and
              Students of Holy Crescent English School to manage classes,
              assignments, homework submissions, and academic evaluations.
            </p>
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-6 text-xs text-slate-300">
          <p>Kempegowda Circle, Magadi Road, Ijoor, Ramanagara, Karnataka – 562159</p>
          <p className="mt-1 text-slate-400">
            Phone: 080-27275554 • holycrescent1992@gmail.com
          </p>
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-1 items-center justify-center bg-[#fafafa] px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Sign in to Portal</h2>
            <p className="mt-1 text-sm text-slate-500">
              Use your school email or student admission number
            </p>
          </div>

          <Card>
            <CardContent className="p-6">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="identifier"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Email or Admission Number
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="identifier"
                      type="text"
                      autoComplete="username"
                      placeholder="name@holycrescentschool.co.in or HCES-2026-001"
                      className="pl-9"
                      {...register("identifier")}
                    />
                  </div>
                  {errors.identifier && (
                    <p className="text-xs text-red-600">
                      {errors.identifier.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="pl-9 pr-10"
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-red-600">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Signing in..." : "Sign In"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-slate-500">
            Forgot your password? Please contact the school administration office.
          </p>
        </div>
      </div>
    </div>
  );
}
