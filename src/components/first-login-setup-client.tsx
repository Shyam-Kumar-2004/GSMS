"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { StancoLogo } from "./stanco-logo";

export function FirstLoginSetupClient({
  fullName,
  email,
  mustResetPassword,
  initialTwoFactorEnabled,
}: {
  fullName: string;
  email: string;
  mustResetPassword: boolean;
  initialTwoFactorEnabled: boolean;
}) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  const [enableAuth, setEnableAuth] = useState(true);
  const [secret, setSecret] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [loadingQr, setLoadingQr] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    fetch("/api/auth/first-login-setup")
      .then((r) => r.json())
      .then((d) => {
        if (d.secret) setSecret(d.secret);
        if (d.qrDataUrl) setQrDataUrl(d.qrDataUrl);
      })
      .catch(() => {})
      .finally(() => setLoadingQr(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg("");

    if (mustResetPassword || newPassword) {
      if (newPassword.length < 8) {
        setErrorMsg("New password must be at least 8 characters.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg("New password and confirmation do not match.");
        return;
      }
    }

    if (enableAuth && !initialTwoFactorEnabled) {
      if (!/^\d{6}$/.test(totpCode.trim())) {
        setErrorMsg("Enter the 6-digit code from your authenticator app (or uncheck Authenticator setup).");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/first-login-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPassword,
          confirmPassword,
          setupAuthenticator: enableAuth && !initialTwoFactorEnabled,
          secret,
          totpCode: totpCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to complete security setup.");
        setSubmitting(false);
        return;
      }

      toast.success("Password & security setup completed.");
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#F4F7FA] dark:bg-[#081D35] p-4 sm:p-6">
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#102840] shadow-float border border-slate-200 dark:border-white/10 overflow-hidden">
        <div className="bg-[#102840] px-6 py-5 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <StancoLogo />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#FFCB05]">
                First-Time Account Security
              </div>
              <h1 className="text-lg font-extrabold leading-tight">
                Reset Password &amp; Set Up Authenticator
              </h1>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
            {fullName}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Signed in as <strong>{email}</strong>.{" "}
            {mustResetPassword
              ? "Please set a personal password to activate your account, and optionally link your Authenticator app for 2-step sign-in."
              : "Configure your Authenticator app for 2-step sign-in or update your password."}
          </p>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Step 1: One-Time Password Reset */}
          <div className="rounded-2xl bg-slate-50 dark:bg-[#0B2239] border border-slate-200 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#102840] dark:text-[#FFCB05]">
              <KeyRound className="w-4 h-4" />
              1. Set New Password {mustResetPassword ? "(Required Once)" : "(Optional)"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPwd ? "text" : "password"}
                    required={mustResetPassword}
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full h-10 pl-9 pr-9 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#102840] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPwd ? "text" : "password"}
                    required={mustResetPassword || Boolean(newPassword)}
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#102840] text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: Authenticator App (TOTP) Setup */}
          <div className="rounded-2xl bg-slate-50 dark:bg-[#0B2239] border border-slate-200 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#102840] dark:text-[#FFCB05]">
                <Smartphone className="w-4 h-4" />
                2. Authenticator App Setup (TOTP)
              </div>
              {initialTwoFactorEnabled ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Already Enabled
                </span>
              ) : (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableAuth}
                    onChange={(e) => setEnableAuth(e.target.checked)}
                    className="rounded"
                  />
                  Enable Authenticator 2FA
                </label>
              )}
            </div>

            {!initialTwoFactorEnabled && enableAuth && (
              <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-4 items-center pt-1">
                <div className="flex flex-col items-center justify-center rounded-2xl bg-white p-2.5 border border-slate-200 mx-auto">
                  {loadingQr ? (
                    <div className="w-[140px] h-[140px] flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                    </div>
                  ) : qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Authenticator QR Code"
                      className="w-[140px] h-[140px]"
                    />
                  ) : null}
                </div>
                <div className="space-y-2.5 text-xs">
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    Scan this QR code with <strong>Google Authenticator</strong>,{" "}
                    <strong>Microsoft Authenticator</strong>, or any TOTP app, then enter the
                    6-digit code below.
                  </p>
                  {secret && (
                    <div className="flex items-center gap-2">
                      <code className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#102840] border border-slate-200 dark:border-white/15 text-[11px] font-mono tracking-wider select-all">
                        {secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(secret);
                          toast.success("Setup key copied.");
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-200/80 dark:bg-white/10 text-[11px] font-semibold hover:bg-[#FFCB05] hover:text-[#102840] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </button>
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold mb-1 text-slate-700 dark:text-slate-200">
                      Enter 6-Digit Verification Code *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      className="w-44 h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#102840] text-center font-extrabold tracking-[0.3em] tabular-nums text-sm"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#F5C400] via-[#FFD52A] to-[#F5C400] text-[#102C4A] font-extrabold text-sm shadow-md hover:brightness-105 transition flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Setup...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Complete Setup &amp; Continue
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
