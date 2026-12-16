"use client";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/utils/validation";
import { useAppDispatch, useAppSelector } from "@/store";
import { login } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GoogleSignInButton } from "@/components/auth/GoogleSignIn";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSafeApplicationPath } from "@/utils/safeDestination";
import Link from "next/link";
import toast from "react-hot-toast";
import { isTerminalAuthError, useClearPasswordOnLeave } from "@/components/auth/passwordHygiene";
import { authService, toAuthPayload } from "@/services/auth.service";
import { useT } from "@/lib/i18n/useT";
import { LiveAnnouncer, SILENT_TOAST, type Announcement } from "@/components/ui/LiveAnnouncer";
import { getPostLoginPath } from "@/utils/authRedirect";

interface LoginFormData {
  email: string;
  password: string;
}

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const { isLoading, error } = useAppSelector((state) => state.auth);
  const [showPassword, setShowPassword] = useState(false);
  // Translated workflow strings (#292)
  const { t, tv, language } = useT();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    setSessionExpired(new URLSearchParams(window.location.search).get('reason') === 'session-expired');
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  // Never leave a submitted password behind after leaving the page or a bfcache restore (#253)
  useClearPasswordOnLeave(() => setValue("password", ""));

  const onSubmit = async (data: LoginFormData) => {
    setAnnouncement({ text: "Signing in…", tone: "polite" });
    try {
      // Send the normalized email; the field keeps what the user typed (#259)
      await dispatch(login(toAuthPayload(data))).unwrap();
      toast.success(t("auth.loginSuccess"), SILENT_TOAST);
      setAnnouncement({ text: "Signed in.", tone: "polite" });
      router.replace(getPostLoginPath(window.location.search));
      router.push(getSafeApplicationPath(searchParams.get("next"), "/chat"));
    } catch (error: unknown) {
      // Privacy-safe (account-enumeration resistance): every login failure shows the same
      // generic message and no server field errors, so the response can't reveal whether an
      // account exists (#258). The email is kept. Terminal failures (wrong credentials,
      // validation) clear and refocus the password; transient ones (network, 5xx) keep it so
      // the user can just resubmit (#253).
      const message = tv(authService.normalizeLoginError(error, language));
      toast.error(message, SILENT_TOAST);
      setAnnouncement({ text: message, tone: "assertive" });
      if (isTerminalAuthError(error)) {
        setValue("password", "");
        setFocus("password");
      }
    }
  };

  const onInvalid = () => {
    toast.error(t("auth.fixErrors"));
  };

  return (
    <div className="w-full max-w-md">
      <div className="mb-12">
        <span className="text-xs text-white/40 font-light tracking-[0.3em] uppercase block mb-6">
          {t("auth.welcomeBack")}
        </span>

      </div>

      {/* Announces sign-in progress and outcome once; the toasts are silent to screen readers (#307) */}
      <LiveAnnouncer announcement={announcement} />
      {sessionExpired && (
        <p role="alert" className="mb-6 text-sm text-amber-300">
          Your session expired. Sign in again to continue where you left off.
        </p>
      )}
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-6">
        <div>
          <label
            htmlFor="email"
            className="block text-xs text-white/60 font-light tracking-wider uppercase mb-3"
          >
            {t("auth.emailAddress")}
          </label>
          <Input
            {...register("email")}
            type="email"
            id="email"
            name="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            aria-required="true"
            aria-invalid={errors.email ? "true" : "false"}
            aria-describedby={errors.email ? "email-error" : undefined}
            className="w-full bg-transparent border border-white/10 text-white placeholder-white/30 px-4 py-3 font-light focus:border-white/30 focus:outline-none transition-colors duration-300"
          />
          {errors.email && (
            <p id="email-error" className="mt-2 text-xs text-red-400 font-light" role="alert">
              {tv(errors.email.message)}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-xs text-white/60 font-light tracking-wider uppercase mb-3"
          >
            {t("auth.password")}
          </label>
          <div className="relative">
            <Input
              {...register("password")}
              type={showPassword ? "text" : "password"}
              id="password"
              name="password"
              autoComplete="current-password"
              placeholder={t("auth.passwordPlaceholder")}
              aria-required="true"
              aria-invalid={errors.password ? "true" : "false"}
              aria-describedby={errors.password ? "password-error" : undefined}
              className="w-full bg-transparent border border-white/10 text-white placeholder-white/30 px-4 py-3 pr-12 font-light focus:border-white/30 focus:outline-none transition-colors duration-300"
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 pr-4 flex items-center"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4 text-white/40 hover:text-white/60 transition-colors" />
              ) : (
                <Eye className="h-4 w-4 text-white/40 hover:text-white/60 transition-colors" />
              )}
            </button>
          </div>
          {errors.password && (
            <p id="password-error" className="mt-2 text-xs text-red-400 font-light" role="alert">
              {tv(errors.password.message)}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-white/40 font-light cursor-pointer">
            <input
              id="remember-me"
              name="remember-me"
              type="checkbox"
              className="w-4 h-4 border border-white/10 bg-transparent"
              aria-describedby="remember-me-desc"
            />
            <span id="remember-me-desc">{t("auth.rememberMe")}</span>
          </label>
          <Link
            href="/auth/forgot-password"
            className="text-white/40 hover:text-white font-light transition-colors"
          >
            {t("auth.forgotPassword")}
          </Link>
        </div>

        {error && (
          <p className="mt-2 text-xs text-red-400 font-light">{error}</p>
        )}

        <Button
          type="submit"
          disabled={isLoading}
          className="group w-full px-10 py-4 text-base font-light rounded-full bg-white text-black hover:bg-white/90 transition-all duration-500 flex items-center justify-center gap-3"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
              {t("auth.signingIn")}
            </>
          ) : (
            <>
              {t("auth.signIn")}
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-500" />
            </>
          )}
        </Button>
      </form>

      <div className="mt-8">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/10" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="px-4 bg-black text-white/40 font-light tracking-wider uppercase">
              {t("auth.orContinueWith")}
            </span>
          </div>
        </div>

        <div className="mt-6">
          <GoogleSignInButton
            onSuccess={() => router.replace(getPostLoginPath(window.location.search))}
            onError={(error) => console.error(error)}
            className="w-full px-10 py-4 text-base font-light rounded-full border border-white/10 text-black hover:text-white hover:border-white/20 transition-all duration-500"
          />
        </div>
      </div>

      <div className="mt-8 text-center">
        <p className="text-sm text-white/40 font-light">
          {t("auth.noAccount")}{" "}
          <Link
            href="/auth/register"
            className="text-white hover:text-white/80 transition-colors"
          >
            {t("auth.signUp")}
          </Link>
        </p>
      </div>
    </div>
  );
}
