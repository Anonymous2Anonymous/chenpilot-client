"use client";

import React, { FormEvent, useEffect, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchProfile, logout, updateProfile } from "@/store/slices/authSlice";
import { SignInActivity } from "@/components/settings/SignInActivity";
import { useReauthPrompt } from "@/components/auth/ReauthDialog";
import { withRecentAuth } from "@/services/auth.service";
import { describeSensitiveActionError } from "@/utils/sensitiveActionErrors";
import { setLanguage, setTheme, setTranslationLanguage, setLocalePreferences } from "@/store/slices/uiSlice";
import { SUPPORTED_FORMAT_LOCALES, type LocaleKind, type LocalePreferences } from "@/lib/i18n/localePreference";
import { SettingsSectionNav } from "@/components/settings/SettingsSectionNav";
import { TRANSLATION_LANGUAGE_NAMES, TranslationLanguage } from "@/lib/translation";
import { ChatLayout } from "@/components/layout/ChatLayout";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { t, LANGUAGES } from "@/lib/i18n/i18n";
import { TrustlinesPanel } from "@/components/dashboard/TrustlinesPanel";
import { MfaSettingsSection } from "@/components/settings/MfaSettingsSection";
import { DangerZone } from "@/components/settings/DangerZone";
import SignOutOtherDevices from "@/components/auth/SignOutOtherDevices";
import apiService from "@/services/api";
import authService from "@/services/auth.service";
import { StellarNetworkBadge } from "@/components/wallet/StellarNetworkBadge";
import toast from "react-hot-toast";
import { PasswordStrengthMeter } from "@/components/auth/(register)/passwordStrengthMeter";
import { changePasswordSchema } from "@/utils/validation";
import { NotificationPermissionStatus } from "@/components/settings/NotificationPermissionStatus";
import { NotificationPreferencesSection } from "@/components/settings/NotificationPreferencesSection";
import { Modal } from "@/components/ui/Modal";
import { AccountSetupChecklist } from "@/components/settings/AccountSetupChecklist";

export default function SettingsPage() {
  const dispatch = useAppDispatch();

  const { isAuthenticated, user, isLoading } = useAppSelector(
    (state) => state.auth
  );
  const { mode: themeMode, language, translationLanguage, localePreferences } = useAppSelector((state) => state.ui) || {
    mode: "dark",
    language: "en",
    translationLanguage: null,
    localePreferences: { date: "en-US", time: "en-US", number: "en-US" },
  };
  const [passwordChangeStage, setPasswordChangeStage] = useState<
    "reauthenticate" | "change-password" | null
  >(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [securityError, setSecurityError] = useState("");
  const [isSecurityActionLoading, setIsSecurityActionLoading] = useState(false);
  const [deletionStatus, setDeletionStatus] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [securityChangeNotice, setSecurityChangeNotice] = useState<{ label: string; timestamp: string } | null>(null);
  // Password prompt for server step-up challenges (REAUTH_REQUIRED) on sensitive calls (#255)
  const reauth = useReauthPrompt();

  const recordSecurityChange = (label: string) => {
    setSecurityChangeNotice({ label, timestamp: new Date().toISOString() });
  };

  // Profile edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(user?.name || '');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchProfile());
    }
  }, [isAuthenticated, dispatch]);

  useEffect(() => {
    authService.clearRecentAuthentication();
    return () => authService.clearRecentAuthentication();
  }, [isAuthenticated]);

  const avatarInitials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : (user?.email?.[0]?.toUpperCase() ?? "?");

  const handleLanguageChange = (lang: "en" | "ar" | "es" | "fr") => {
    dispatch(setLanguage(lang));
  };

  const closePasswordChange = () => {
    authService.clearRecentAuthentication();
    setPasswordChangeStage(null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setSecurityError("");
  };

  const handleReauthentication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSecurityError("");
    setIsSecurityActionLoading(true);

    try {
      await authService.reauthenticate(user?.email ?? "", currentPassword);
      setPasswordChangeStage("change-password");
    } catch (error) {
      setSecurityError(
        error instanceof Error ? error.message : "Re-authentication failed",
      );
    } finally {
      setIsSecurityActionLoading(false);
    }
  };

  const handlePasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSecurityError("");

    if (!authService.hasRecentAuthentication()) {
      setCurrentPassword("");
      setPasswordChangeStage("reauthenticate");
      setSecurityError(
        "Your verification expired. Please verify your identity again.",
      );
      return;
    }

    const validation = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!validation.success) {
      setSecurityError(validation.error.issues[0]?.message ?? "Invalid password");
      return;
    }

    setIsSecurityActionLoading(true);
    try {
      const response = await withRecentAuth(
        "change_password",
        () => apiService.changePassword(currentPassword, newPassword),
        reauth.prompt,
      );
      if (!response.success) {
        throw new Error(response.message || "Password change failed");
      }
      toast.success("Password changed successfully");
      recordSecurityChange("Password changed");
      closePasswordChange();
    } catch (error) {
      setSecurityError(describeSensitiveActionError(error) || "Password change failed");
    } finally {
      reauth.close();
      setIsSecurityActionLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (isDeleting) return;

    setIsDeleting(true);
    setDeletionStatus(null);

    try {
      // A server step-up challenge prompts for the password and retries once; local data is
      // only cleared after the server accepted (or definitively failed) the deletion (#255)
      const result = await withRecentAuth("delete_account", () => apiService.deleteAccount(), reauth.prompt);

      const remaining = result.remaining.length
        ? ` Remaining: ${result.remaining.join(", ")}.`
        : "";

      const removed = result.removed.length
        ? ` Removed: ${result.removed.join(", ")}.`
        : "";

      if (!result.api) {
        setDeletionStatus(
          `API deletion failed.${removed}${remaining} On-chain history cannot be deleted.`
        );
      } else if (result.remaining.length > 0) {
        setDeletionStatus(
          `Account deletion partially completed.${removed}${remaining} On-chain history cannot be deleted.`
        );
      } else {
        setDeletionStatus(
          "Account deleted. On-chain history cannot be deleted."
        );

        await dispatch(logout());
        setIsDeleteAccountOpen(false);
      }
    } catch (error: unknown) {
      setDeletionStatus(describeSensitiveActionError(error) || "Account deletion failed.");
    } finally {
      reauth.close();
      setIsDeleting(false);
    }
  };

  const handleEditClick = () => {
    setIsEditing(true);
    setEditedName(user?.name || '');
    setSaveStatus('idle');
    setLocalError(null);
  };

  const handleCancelClick = () => {
    setIsEditing(false);
    setEditedName(user?.name || '');
    setSaveStatus('idle');
    setLocalError(null);
  };

  const handleSaveClick = async () => {
    // Validate name
    if (!editedName || editedName.trim().length === 0) {
      setLocalError('Name is required');
      setSaveStatus('error');
      return;
    }

    if (editedName.trim().length < 2) {
      setLocalError('Name must be at least 2 characters');
      setSaveStatus('error');
      return;
    }

    if (editedName.trim().length > 50) {
      setLocalError('Name must be less than 50 characters');
      setSaveStatus('error');
      return;
    }

    setSaveStatus('pending');
    setLocalError(null);

    try {
      const result = await dispatch(updateProfile({ name: editedName.trim() }));

      if (updateProfile.fulfilled.match(result)) {
        setSaveStatus('success');
        setIsEditing(false);
        // Clear success message after 3 seconds
        setTimeout(() => setSaveStatus('idle'), 3000);
      } else {
        setSaveStatus('error');
        setLocalError(result.payload as string || 'Failed to update profile');
      }
    } catch {
      setSaveStatus('error');
      setLocalError('An unexpected error occurred');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-32 w-32 animate-spin rounded-full border-b-2 border-primary-600" />
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <ChatLayout>
      <div className="relative flex h-full flex-col overflow-hidden bg-black text-white">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:50px_50px]" />
        </div>

        <div className="relative z-10 flex-1 overflow-auto">
          <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-6">
              <h1 className="mb-2 text-2xl font-bold text-white">
                {t(language, "settings.title")}
              </h1>

              <p className="text-gray-300">
                {t(language, "settings.description")}
              </p>
            </div>

            {/* Navigable sections (#300) */}
            <SettingsSectionNav />

            <div className="space-y-6">
              <section id="settings-profile" aria-labelledby="settings-profile-heading" className="scroll-mt-20 space-y-6">
                <h2 id="settings-profile-heading" tabIndex={-1} className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-black focus:px-2 focus:py-1">Profile</h2>
              {/* Profile Settings */}
              <Card>
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-medium text-white">
                      {t(language, "settings.profile")}
                    </h3>
                    {!isEditing ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleEditClick}
                      >
                        Edit Profile
                      </Button>
                    ) : (
                      <div className="flex space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleCancelClick}
                          disabled={saveStatus === 'pending'}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={handleSaveClick}
                          loading={saveStatus === 'pending'}
                          disabled={saveStatus === 'pending'}
                        >
                          Save
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Success/Error Messages */}
                  {saveStatus === 'success' && (
                    <div className="mb-4 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                      <p className="text-green-400 text-sm">Profile updated successfully!</p>
                    </div>
                  )}
                  {localError && (
                    <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                      <p className="text-red-400 text-sm">{localError}</p>
                    </div>
                  )}

                  {isLoading ? (
                    <div className="mb-4 flex items-center space-x-3">
                      <div className="h-16 w-16 animate-pulse rounded-full bg-gray-700" />
                      <div className="space-y-2">
                        <div className="h-4 w-32 animate-pulse rounded bg-gray-700" />
                        <div className="h-3 w-48 animate-pulse rounded bg-gray-700" />
                      </div>
                    </div>
                  ) : (
                    <div className="mb-6 flex items-center space-x-4">
                      <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xl font-bold text-white">
                        {avatarInitials}
                      </div>

                      <div>
                        <p className="font-medium text-white">
                          {user?.name || "—"}
                        </p>

                        <p className="text-sm text-gray-400">
                          {user?.email || "—"}
                        </p>

                        <span className="mt-1 inline-block rounded-full bg-gray-800 px-2 py-0.5 text-xs capitalize text-gray-300">
                          {user?.authProvider ?? "email"}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-4">
                    <Input
                      label="Name"
                      value={isEditing ? editedName : user?.name || ""}
                      onChange={isEditing ? (e) => {
                        setEditedName(e.target.value);
                        // Clear error when user types
                        if (localError) {
                          setLocalError(null);
                          setSaveStatus('idle');
                        }
                      } : undefined}
                      disabled={!isEditing}
                      placeholder="Your display name"
                      helperText={isEditing ? "Enter your display name" : "Your display name"}
                      error={localError && saveStatus === 'error' ? ' ' : undefined}
                    />

                    <Input
                      label="Email"
                      helperText="Managed by your account. Editing isn't available here yet."
                      value={user?.email || ""}
                      disabled
                      placeholder="Your email address"
                    />

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-gray-300">
                          Wallet Address
                        </span>

                        <StellarNetworkBadge />
                      </div>

                      <Input
                        value={user?.address || ""}
                        disabled
                        aria-label="Wallet Address"
                        helperText="Your wallet address is fixed and can't be changed."
                        placeholder="Your Stellar wallet address"
                      />
                    </div>
                  </div>
                </div>
              </Card>

              <AccountSetupChecklist
                emailVerified={Boolean(user?.isEmailVerified)}
                accountFunded={Boolean(user?.isFunded)}
                accountDeployed={Boolean(user?.isDeployed)}
              />

              </section>

              <section id="settings-appearance" aria-labelledby="settings-appearance-heading" className="scroll-mt-20 space-y-6">
                <h2 id="settings-appearance-heading" tabIndex={-1} className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-black focus:px-2 focus:py-1">Appearance & language</h2>
              {/* Appearance Settings */}
              <Card>
                <div className="p-6">
                  <h3 className="mb-4 text-lg font-medium text-white">
                    {t(language, "settings.appearance")}
                  </h3>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-300">
                      {t(language, "settings.theme")}
                    </label>

                    <div className="flex space-x-4">
                      <Button
                        variant={themeMode === "light" ? "primary" : "ghost"}
                        size="sm"
                        aria-pressed={themeMode === "light"}
                        onClick={() => dispatch(setTheme("light"))}
                      >
                        {t(language, "settings.light")}
                      </Button>

                      <Button
                        variant={themeMode === "dark" ? "primary" : "ghost"}
                        size="sm"
                        aria-pressed={themeMode === "dark"}
                        onClick={() => dispatch(setTheme("dark"))}
                      >
                        {t(language, "settings.dark")}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Language Settings */}
              <Card>
                <div className="p-6">
                  <h3 className="mb-4 text-lg font-medium text-white">
                    {t(language, "settings.language")}
                  </h3>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {LANGUAGES.map((lang) => (
                      <Button
                        key={lang.code}
                        variant={language === lang.code ? "primary" : "ghost"}
                        size="sm"
                        onClick={() =>
                          handleLanguageChange(
                            lang.code as "en" | "ar" | "es" | "fr"
                          )
                        }
                        className="w-full"
                      >
                        {lang.name}
                      </Button>
                    ))}
                  </div>

                  {/* Preferred language for on-demand message translation (#83) */}
                  <label htmlFor="translation-language" className="mt-6 mb-2 block text-sm font-medium text-gray-300">
                    Translate messages into
                  </label>
                  <select
                    id="translation-language"
                    value={translationLanguage ?? ""}
                    onChange={(e) =>
                      dispatch(setTranslationLanguage((e.target.value || null) as TranslationLanguage | null))
                    }
                    className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                  >
                    <option value="">Same as app language</option>
                    {(Object.keys(TRANSLATION_LANGUAGE_NAMES) as TranslationLanguage[]).map((code) => (
                      <option key={code} value={code}>
                        {TRANSLATION_LANGUAGE_NAMES[code]}
                      </option>
                    ))}
                  </select>
                </div>
              </Card>

              {/* Regional format preferences: date, time, and number locale */}
              <Card>
                <div className="p-6">
                  <h3 className="mb-4 text-lg font-medium text-white">
                    Regional preferences
                  </h3>
                  <p className="mb-4 text-sm text-gray-400">
                    Choose the locale used to format dates, times, and numbers. Each category can differ from the app language.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {(
                      [
                        ["date", "Date format", "e.g. 15 May 2026 vs 05/15/2026"],
                        ["time", "Time format", "e.g. 14:30 vs 2:30 PM"],
                        ["number", "Number format", "e.g. 1,234.5 vs 1.234,5"],
                      ] as Array<[LocaleKind, string, string]>
                    ).map(([kind, label, hint]) => (
                      <div key={kind}>
                        <label
                          htmlFor={`locale-pref-${kind}`}
                          className="mb-1 block text-sm font-medium text-gray-300"
                        >
                          {label}
                        </label>
                        <select
                          id={`locale-pref-${kind}`}
                          value={localePreferences?.[kind] ?? "en-US"}
                          onChange={(e) =>
                            dispatch(
                              setLocalePreferences({ [kind]: e.target.value } as Partial<LocalePreferences>),
                            )
                          }
                          className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          {SUPPORTED_FORMAT_LOCALES.map((loc) => (
                            <option key={loc.code} value={loc.code}>
                              {loc.name}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-xs text-gray-500">{hint}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              </section>

              <section id="settings-wallet" aria-labelledby="settings-wallet-heading" className="scroll-mt-20 space-y-6">
                <h2 id="settings-wallet-heading" tabIndex={-1} className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-black focus:px-2 focus:py-1">Wallet</h2>
              {/* Stellar Trustlines Management */}
              <TrustlinesPanel />

              </section>

              <section id="settings-notifications" aria-labelledby="settings-notifications-heading" className="scroll-mt-20 space-y-6">
                <h2 id="settings-notifications-heading" tabIndex={-1} className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-black focus:px-2 focus:py-1">Notifications</h2>
              {/* Notifications */}
              <Card>
                <div className="p-6">
                  <h3 className="mb-4 text-lg font-medium text-white">
                    {t(language, "settings.notifications")}
                  </h3>

                  <div className="space-y-4">
                    {/* Browser permission: read without prompting, requested only on click (#302) */}
                    <NotificationPermissionStatus />
                    {/* Saved account preferences, controlled and persisted (#301) */}
                    <NotificationPreferencesSection />
                  </div>
                </div>
              </Card>

              </section>

              <section id="settings-security" aria-labelledby="settings-security-heading" className="scroll-mt-20 space-y-6">
                <h2 id="settings-security-heading" tabIndex={-1} className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-black focus:px-2 focus:py-1">Security</h2>
              {/* Security. Sensitive calls also honour server step-up challenges (#255, ADR-0006) */}
              <Card>
                <div className="p-6">
                  <h3 className="mb-4 text-lg font-medium text-white">
                    {t(language, "settings.security")}
                  </h3>

                  <div className="space-y-4">
                    {securityChangeNotice && (
                      <p role="status" className="rounded border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                        Security setting changed: {securityChangeNotice.label} · <time dateTime={securityChangeNotice.timestamp}>{new Date(securityChangeNotice.timestamp).toLocaleString()}</time>
                      </p>
                    )}
                    <MfaSettingsSection
                      authProvider={user?.authProvider}
                      email={user?.email}
                      language={language}
                      isEmailVerified={Boolean(user?.isEmailVerified)}
                      linkedAuthMethods={user?.linkedAuthMethods}
                      onSecurityChange={recordSecurityChange}
                    />
                    <SignOutOtherDevices />
                    {user?.authProvider === "google" ? (
                      <div>
                        <Button
                          disabled
                          variant="ghost"
                          className="w-full justify-start"
                        >
                          Change Password
                        </Button>
                        <p className="mt-2 text-sm text-gray-400">
                          Password changes are unavailable for Google sign-in
                          accounts.
                        </p>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        className="w-full justify-start"
                        onClick={() => {
                          setCurrentPassword("");
                          setNewPassword("");
                          setConfirmPassword("");
                          setSecurityError("");
                          setPasswordChangeStage("reauthenticate");
                        }}
                      >
                        Change Password
                      </Button>
                    )}
                    <DangerZone
                      email={user?.email || ""}
                      disabled={isDeleting}
                      onDelete={() => {
                        setDeletionStatus(null);
                        setIsDeleteAccountOpen(true);
                      }}
                    />

                    {deletionStatus && (
                      <p role="status" className="text-sm text-amber-400">
                        {deletionStatus}
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Recent sign-in activity (#257) */}
              <Card>
                <div className="p-6">
                  <h3 className="text-lg font-medium text-white mb-4">Recent sign-in activity</h3>
                  <SignInActivity />
                </div>
              </Card>
              </section>
            </div>
          </div>
        </div>
        {reauth.dialog}
        {passwordChangeStage && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            role="presentation"
          >
            <section
              aria-labelledby="password-change-title"
              aria-modal="true"
              className="w-full max-w-md rounded-lg border border-gray-700 bg-gray-900 p-6 shadow-xl"
              role="dialog"
            >
              <h2
                className="mb-4 text-lg font-semibold text-white"
                id="password-change-title"
              >
                {passwordChangeStage === "reauthenticate"
                  ? "Verify your identity"
                  : "Change password"}
              </h2>
              <form
                onSubmit={
                  passwordChangeStage === "reauthenticate"
                    ? handleReauthentication
                    : handlePasswordChange
                }
              >
                <div className="space-y-4">
                  {passwordChangeStage === "reauthenticate" ? (
                    <Input
                      autoComplete="current-password"
                      autoFocus
                      aria-label="Current password"
                      label="Current password"
                      onChange={(event) =>
                        setCurrentPassword(event.target.value)
                      }
                      placeholder="Enter your current password"
                      required
                      type="password"
                      value={currentPassword}
                    />
                  ) : (
                    <>
                      <p className="text-sm text-gray-300">
                        Identity verified. This verification expires after five
                        minutes.
                      </p>
                      <Input
                        autoComplete="new-password"
                        aria-label="New password"
                        label="New password"
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder="Enter a new password"
                        required
                        type="password"
                        value={newPassword}
                      />
                      <Input
                        autoComplete="new-password"
                        aria-label="Confirm new password"
                        label="Confirm new password"
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        placeholder="Confirm your new password"
                        required
                        type="password"
                        value={confirmPassword}
                      />
                      <PasswordStrengthMeter password={newPassword} />
                    </>
                  )}
                  {securityError && (
                    <p className="text-sm text-red-400" role="alert">
                      {securityError}
                    </p>
                  )}
                  <div className="flex justify-end gap-3">
                    <Button
                      disabled={isSecurityActionLoading}
                      onClick={closePasswordChange}
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                    <Button
                      disabled={isSecurityActionLoading}
                      loading={isSecurityActionLoading}
                      type="submit"
                    >
                      {passwordChangeStage === "reauthenticate"
                        ? "Verify identity"
                        : "Save password"}
                    </Button>
                  </div>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>

      {/* Delete Account Confirmation Modal */}
      <Modal
        isOpen={isDeleteAccountOpen}
        onClose={() => {
          if (!isDeleting) setIsDeleteAccountOpen(false);
        }}
        title="Delete Account"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            You are about to permanently delete the account for{" "}
            <strong>{user?.email || "this user"}</strong> and all associated data.
            This action cannot be undone.
          </p>
          {deletionStatus && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {deletionStatus}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={isDeleting}
              onClick={() => setIsDeleteAccountOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isDeleting}
              loading={isDeleting}
              onClick={() => void handleDeleteAccount()}
            >
              Delete Account
            </Button>
          </div>
        </div>
      </Modal>
    </ChatLayout>
  );
}