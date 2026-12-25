"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, MapPin, User } from "lucide-react";
import { useApp } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";
import { OFFICIAL_CITIES } from "@/types/api";
import { ErrorBanner } from "@/components/StateViews";
import { ThemeQuickToggle } from "@/components/ThemeSwitcher";

function AuthFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { login, register } = useApp();

  const [mode, setMode] = useState<"login" | "register">(
    params.get("mode") === "register" ? "register" : "login"
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState<string>("Bengaluru");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
        router.push("/home");
      } else {
        await register({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          city,
        });
        router.push("/onboarding");
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Authentication failed. Please check your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-purple-royal"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Twiggy Genie
          </Link>
          <ThemeQuickToggle />
        </div>

        <div className="card-elevated rounded-[2rem] p-7 sm:p-8">
          <div className="text-center">
            <img
              src="/images/genie-girl-hero.jpg"
              alt="Twiggy Genie"
              className="mx-auto mb-3 h-24 w-24 rounded-full object-cover object-top shadow-lg ring-4 ring-surface-tint"
            />
            <h1 className="font-display text-2xl font-bold text-ink">
              {mode === "login" ? "Welcome Back!" : "Create Your Account"}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              {mode === "login"
                ? "Sign in to continue your allergy-safe food journey."
                : "Set up Twiggy Genie for personalized, safe AI ordering."}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 rounded-2xl bg-lavender p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-xl py-2 text-sm font-semibold transition ${
                mode === "login"
                  ? "bg-white text-purple-royal shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-xl py-2 text-sm font-semibold transition ${
                mode === "register"
                  ? "bg-white text-purple-royal shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && <ErrorBanner message={error} />}

            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Full Name
                </label>
                <div className="flex items-center gap-2 rounded-2xl border border-lavender-border bg-white px-3.5 py-2.5 focus-within:border-purple-royal focus-within:ring-2 focus-within:ring-purple-royal/15">
                  <User className="h-4 w-4 text-purple-royal" />
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Satyavathi S"
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Email Address
              </label>
              <div className="flex items-center gap-2 rounded-2xl border border-lavender-border bg-white px-3.5 py-2.5 focus-within:border-purple-royal focus-within:ring-2 focus-within:ring-purple-royal/15">
                <Mail className="h-4 w-4 text-purple-royal" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Password
              </label>
              <div className="flex items-center gap-2 rounded-2xl border border-lavender-border bg-white px-3.5 py-2.5 focus-within:border-purple-royal focus-within:ring-2 focus-within:ring-purple-royal/15">
                <Lock className="h-4 w-4 text-purple-royal" />
                <input
                  required
                  minLength={mode === "register" ? 8 : 1}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "Minimum 8 characters" : "Enter password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="text-ink-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Default City
                </label>
                <div className="flex items-center gap-2 rounded-2xl border border-lavender-border bg-white px-3.5 py-2.5 focus-within:border-purple-royal">
                  <MapPin className="h-4 w-4 text-purple-royal" />
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-transparent text-sm font-medium focus:outline-none"
                  >
                    {OFFICIAL_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Sign In" : "Create Account & Personalize"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-ink-muted">
            Authenticated securely via FastAPI JWT + Argon2 password hashing.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-ivory" />}>
      <AuthFormInner />
    </Suspense>
  );
}
