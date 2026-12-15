import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HardDrive,
  LogOut,
  MailCheck,
  Wallet,
} from 'lucide-react';
import {
  refreshCurrentUser,
  registerWithEmail,
  resendVerificationEmail,
  resetPasswordWithEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../firebase';
import { useI18n } from '../i18n/translations';
import { LanguageSwitch } from './LanguageSwitch';

type EmailMode = 'signin' | 'signup' | 'reset';

interface AuthGateProps {
  onStartLocalDrive: () => void;
  pendingVerificationUser?: User | null;
  onVerificationSuccess?: () => void;
  onSignOutPending?: () => Promise<void>;
  canReturnToLocal?: boolean;
  onReturnToLocal?: () => void;
}

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthGate({
  onStartLocalDrive,
  pendingVerificationUser = null,
  onVerificationSuccess,
  onSignOutPending,
  canReturnToLocal = false,
  onReturnToLocal,
}: AuthGateProps) {
  const { t } = useI18n();
  const [emailMode, setEmailMode] = useState<EmailMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const mapAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '').toLowerCase()
        : '';
    const msg = (err instanceof Error ? err.message : '').toLowerCase();

    if (
      code.includes('popup-closed-by-user') ||
      code.includes('cancelled-popup-request') ||
      code.includes('canceled') ||
      msg.includes('popup-closed-by-user') ||
      msg.includes('canceled') ||
      msg.includes('cancelled')
    ) {
      return t.auth.popupClosed;
    }
    if (code.includes('popup-blocked') || msg.includes('popup-blocked')) {
      return t.auth.popupBlocked;
    }
    if (code.includes('invalid-email')) {
      return t.auth.errInvalidEmail;
    }
    if (code.includes('weak-password')) {
      return t.auth.errWeakPassword;
    }
    if (
      code.includes('wrong-password') ||
      code.includes('invalid-credential') ||
      code.includes('user-not-found')
    ) {
      return t.auth.errWrongCredentials;
    }
    if (code.includes('email-already-in-use')) {
      return t.auth.errEmailInUse;
    }
    if (code.includes('operation-not-allowed')) {
      return t.auth.errEmailNotEnabled;
    }
    if (code.includes('network-request-failed') || msg.includes('network')) {
      return t.auth.errOffline;
    }
    const rawDetail =
      (err instanceof Error && err.message) || code
        ? `${code ? `${code}: ` : ''}${err instanceof Error ? err.message : ''}`.trim()
        : '';
    return rawDetail ? `${t.auth.signInError} (${rawDetail})` : t.auth.signInError;
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim()) {
      setError(t.auth.errInvalidEmail);
      return;
    }
    if (emailMode !== 'reset' && password.length < 6) {
      setError(t.auth.errWeakPassword);
      return;
    }

    setEmailLoading(true);
    try {
      if (emailMode === 'reset') {
        await resetPasswordWithEmail(email);
        setNotice(t.auth.resetSent);
        setEmailMode('signin');
      } else if (emailMode === 'signup') {
        await registerWithEmail(name, email, password);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setEmailLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!pendingVerificationUser) return;
    setVerifyLoading(true);
    setError(null);
    setNotice(null);
    try {
      const ok = await refreshCurrentUser(pendingVerificationUser);
      if (ok) {
        onVerificationSuccess?.();
      } else {
        setError(t.auth.emailNotVerifiedYet);
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerificationUser) return;
    setVerifyLoading(true);
    setError(null);
    setNotice(null);
    try {
      await resendVerificationEmail(pendingVerificationUser);
      setNotice(t.auth.verifySent);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setVerifyLoading(false);
    }
  };

  const anyLoading = googleLoading || emailLoading || verifyLoading;

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden scroll-touch bg-[#F4F6FA] flex flex-col">
      <header className="sticky top-0 z-20 pt-[var(--app-safe-top)] bg-[#F4F6FA]/90 backdrop-blur-xl border-b border-black/[0.05]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {canReturnToLocal && onReturnToLocal ? (
              <button
                type="button"
                onClick={onReturnToLocal}
                className="p-2 -ml-1 text-[#0F172A] hover:bg-black/[0.05] rounded-full transition-colors cursor-pointer shrink-0"
                aria-label={t.auth.backToApp}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-xl bg-[#14171F] flex items-center justify-center text-white shrink-0">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
            )}
            <span className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A] truncate">
              {t.brand}
            </span>
          </div>

          <LanguageSwitch />
        </div>
      </header>

      <main className="flex-1 flex flex-col px-4 py-6 sm:py-10 pb-[calc(1.5rem+var(--app-safe-bottom))]">
        <div className="w-full max-w-[420px] mx-auto my-auto bg-white border border-black/[0.05] rounded-[28px] p-5 sm:p-7 shadow-[0_10px_34px_rgba(15,23,42,0.05)] space-y-5">
          {pendingVerificationUser ? (
            <div className="space-y-5 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <MailCheck className="w-6 h-6" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <h1 className="text-xl font-bold text-[#0F172A]">
                  {t.auth.verifyTitle}
                </h1>
                <p className="text-xs font-medium text-[#2563EB] break-all">
                  {pendingVerificationUser.email}
                </p>
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed pt-1">
                  {t.auth.verifyDesc}
                </p>
              </div>

              {error && (
                <p className="text-xs sm:text-sm text-[#EF4444] bg-[#FEF2F2] border border-[#EF4444]/20 rounded-2xl px-3.5 py-2.5 text-left">
                  {error}
                </p>
              )}

              {notice && (
                <p className="text-xs sm:text-sm text-[#16A34A] bg-[#F0FDF4] border border-[#16A34A]/20 rounded-2xl px-3.5 py-2.5 text-left">
                  {notice}
                </p>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleCheckVerified}
                  disabled={verifyLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#14171F] hover:bg-[#1E293B] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {verifyLoading ? t.auth.wait : t.auth.verifyCheckBtn}
                </button>

                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={verifyLoading}
                  className="w-full px-5 py-2.5 text-xs sm:text-sm font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-black/[0.06] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                >
                  {t.auth.resendVerifyBtn}
                </button>
              </div>

              <div className="pt-2 border-t border-black/[0.05] flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={onStartLocalDrive}
                  className="text-[#64748B] hover:text-[#0F172A] font-medium cursor-pointer"
                >
                  {t.auth.startLocalDrive}
                </button>
                {onSignOutPending && (
                  <button
                    type="button"
                    onClick={() => void onSignOutPending()}
                    className="inline-flex items-center gap-1 text-[#EF4444] hover:underline font-medium cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.header.signOut}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="text-center space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
                  {t.brand}
                </h1>
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  {t.auth.minimalSubtitle}
                </p>
              </div>

              {/* 1. Login with Google */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={anyLoading}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-black/[0.12] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer shadow-xs"
              >
                <GoogleMark />
                <span>
                  {googleLoading ? t.auth.signingIn : t.auth.loginWithGoogle}
                </span>
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#94A3B8]">
                <span className="h-px flex-1 bg-black/[0.06]" />
                <span>{t.auth.orDivider}</span>
                <span className="h-px flex-1 bg-black/[0.06]" />
              </div>

              {/* 2. Login with Email & Password */}
              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {emailMode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-medium text-[#64748B] mb-1"
                    >
                      {t.auth.nameLabel}
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      maxLength={80}
                      placeholder={t.auth.namePlaceholder}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#64748B] mb-1"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder={t.auth.emailPlaceholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
                  />
                </div>

                {emailMode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-[#64748B]"
                      >
                        {t.auth.passwordLabel}
                      </label>
                      {emailMode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEmailMode('reset');
                            setError(null);
                            setNotice(null);
                          }}
                          className="text-[11px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                        >
                          {t.auth.forgotPassword}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          emailMode === 'signup'
                            ? 'new-password'
                            : 'current-password'
                        }
                        required
                        minLength={6}
                        placeholder={t.auth.passwordPlaceholder}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-black/[0.08] rounded-xl focus:outline-none focus:bg-white focus:border-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p className="text-xs text-[#EF4444] bg-[#FEF2F2] border border-[#EF4444]/20 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                {notice && (
                  <p className="text-xs text-[#16A34A] bg-[#F0FDF4] border border-[#16A34A]/20 rounded-xl px-3 py-2">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={anyLoading}
                  className="w-full px-5 py-3 text-sm font-semibold text-white bg-[#14171F] hover:bg-[#1E293B] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                >
                  {emailLoading
                    ? t.auth.wait
                    : emailMode === 'signup'
                      ? t.auth.createAccountBtn
                      : emailMode === 'reset'
                        ? t.auth.sendResetBtn
                        : t.auth.loginWithEmail}
                </button>

                <div className="text-center pt-0.5">
                  {emailMode === 'signin' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode('signup');
                        setError(null);
                        setNotice(null);
                      }}
                      className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      {t.auth.switchToSignUp}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode('signin');
                        setError(null);
                        setNotice(null);
                      }}
                      className="text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      {emailMode === 'reset'
                        ? t.auth.backToSignIn
                        : t.auth.switchToSignIn}
                    </button>
                  )}
                </div>
              </form>

              {/* Divider */}
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#94A3B8]">
                <span className="h-px flex-1 bg-black/[0.06]" />
                <span>{t.auth.orDivider}</span>
                <span className="h-px flex-1 bg-black/[0.06]" />
              </div>

              {/* 3. Start with Local Drive */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onStartLocalDrive}
                  disabled={anyLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                >
                  <HardDrive className="w-4 h-4 text-[#475569]" aria-hidden="true" />
                  <span>{t.auth.startLocalDrive}</span>
                </button>
                <p className="text-[11px] text-[#64748B] text-center leading-relaxed px-1">
                  {t.auth.localDriveHint}
                </p>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
