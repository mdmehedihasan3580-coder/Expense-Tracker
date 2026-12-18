import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  X,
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
import { AmbientBackdrop } from './layout/AmbientBackdrop';
import { glassBadgeStyle } from '../utils/glassBadge';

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
  const [emailModalOpen, setEmailModalOpen] = useState(false);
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

  useEffect(() => {
    if (!emailModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !emailLoading) {
        setEmailModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [emailModalOpen, emailLoading]);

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
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden scroll-touch liquid-canvas flex flex-col">
      <AmbientBackdrop variant="workspace" />
      <header className="sticky top-0 z-20 pt-[var(--app-safe-top)] bg-white/55 dark:bg-[#0B0F1A]/65 backdrop-blur-2xl border-b border-white/70 dark:border-white/[0.1]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {canReturnToLocal && onReturnToLocal ? (
              <button
                type="button"
                onClick={onReturnToLocal}
                className="p-2 -ml-1 text-[#0F172A] dark:text-[#F5F5F7] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer shrink-0"
                aria-label={t.auth.backToApp}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="relative w-8 h-8 rounded-xl liquid-fab bg-gradient-to-br from-[#1E293B] to-[#0F172A] dark:from-[#2A3347] dark:to-[#181E2C] flex items-center justify-center text-white shrink-0 shadow-[0_6px_14px_rgba(15,23,42,0.18)]">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
            )}
            <span className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F5F5F7] truncate">
              {t.brand}
            </span>
          </div>

          <LanguageSwitch />
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col px-4 py-6 sm:py-10 pb-[calc(1.5rem+var(--app-safe-bottom))]">
        <div className="w-full max-w-[420px] mx-auto my-auto liquid-modal rounded-[28px] p-5 sm:p-7 space-y-5">
          {pendingVerificationUser ? (
            <div className="space-y-5 text-center">
              <div
                className="w-12 h-12 mx-auto rounded-2xl liquid-icon-badge flex items-center justify-center"
                style={glassBadgeStyle('#2563EB', '#DBEAFE')}
                aria-hidden="true"
              >
                <MailCheck className="w-6 h-6" strokeWidth={1.9} />
              </div>

              <div className="space-y-1.5">
                <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F5F5F7]">
                  {t.auth.verifyTitle}
                </h1>
                <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] break-all">
                  {pendingVerificationUser.email}
                </p>
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed pt-1">
                  {t.auth.verifyDesc}
                </p>
              </div>

              {error && (
                <p className="text-xs sm:text-sm text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-2xl px-3.5 py-2.5 text-left">
                  {error}
                </p>
              )}

              {notice && (
                <p className="text-xs sm:text-sm text-[#16A34A] dark:text-[#4ADE80] bg-[#F0FDF4] dark:bg-[#16A34A]/15 border border-[#16A34A]/20 rounded-2xl px-3.5 py-2.5 text-left">
                  {notice}
                </p>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleCheckVerified}
                  disabled={verifyLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#14171F] dark:bg-[#0A84FF] hover:bg-[#1E293B] dark:hover:bg-[#2593FF] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {verifyLoading ? t.auth.wait : t.auth.verifyCheckBtn}
                </button>

                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={verifyLoading}
                  className="liquid-control w-full px-5 py-2.5 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F5F5F7] hover:brightness-105 disabled:opacity-60 rounded-2xl transition-all cursor-pointer"
                >
                  {t.auth.resendVerifyBtn}
                </button>
              </div>

              <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.07] flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={onStartLocalDrive}
                  className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white font-medium cursor-pointer"
                >
                  {t.auth.startLocalDrive}
                </button>
                {onSignOutPending && (
                  <button
                    type="button"
                    onClick={() => void onSignOutPending()}
                    className="inline-flex items-center gap-1 text-[#EF4444] dark:text-[#F87171] hover:underline font-medium cursor-pointer"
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
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F5F5F7]">
                  {t.brand}
                </h1>
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                  {t.auth.minimalSubtitle}
                </p>
              </div>

              {error && !emailModalOpen && (
                <p className="text-xs text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3 py-2 text-center">
                  {error}
                </p>
              )}

              {/* 1. Login with Google & 2. Login with Email & Password */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={anyLoading}
                  className="liquid-control w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] hover:brightness-105 disabled:opacity-60 rounded-2xl transition-all cursor-pointer"
                >
                  <GoogleMark />
                  <span>
                    {googleLoading ? t.auth.signingIn : t.auth.loginWithGoogle}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('signin');
                    setError(null);
                    setNotice(null);
                    setEmailModalOpen(true);
                  }}
                  disabled={anyLoading}
                  className="w-full px-5 py-3 text-sm font-semibold text-white bg-[#14171F] dark:bg-[#0A84FF] hover:bg-[#1E293B] dark:hover:bg-[#2593FF] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                >
                  {t.auth.loginWithEmail}
                </button>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#94A3B8] dark:text-[#64748B]">
                <span className="h-px flex-1 bg-black/[0.06] dark:bg-white/[0.08]" />
                <span>{t.auth.orDivider}</span>
                <span className="h-px flex-1 bg-black/[0.06] dark:bg-white/[0.08]" />
              </div>

              {/* 3. Start with Local Drive */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onStartLocalDrive}
                  disabled={anyLoading}
                  className="liquid-control w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] hover:brightness-105 disabled:opacity-60 rounded-2xl transition-all cursor-pointer"
                >
                  <HardDrive className="w-4 h-4 text-[#475569] dark:text-[#94A3B8]" aria-hidden="true" />
                  <span>{t.auth.startLocalDrive}</span>
                </button>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] text-center leading-relaxed px-1">
                  {t.auth.localDriveHint}
                </p>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Email & Password Popup Modal */}
      {emailModalOpen &&
        !pendingVerificationUser &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            aria-label={t.auth.loginWithEmail}
            onClick={(e) => {
              if (e.target === e.currentTarget && !emailLoading) {
                setEmailModalOpen(false);
              }
            }}
          >
            <div className="w-full max-w-[400px] liquid-modal rounded-[28px] p-5 sm:p-6 space-y-4 shadow-[0_24px_60px_rgba(15,23,42,0.28)] dark:shadow-[0_28px_70px_rgba(0,0,0,0.7)]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                  {emailMode === 'signup'
                    ? t.auth.createAccountBtn
                    : emailMode === 'reset'
                      ? t.auth.forgotPassword
                      : t.auth.loginWithEmail}
                </h2>
                <button
                  type="button"
                  disabled={emailLoading}
                  onClick={() => setEmailModalOpen(false)}
                  aria-label={t.modal.close}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {emailMode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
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
                      className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#1F2430]/80 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#232836] focus:border-[#2563EB] dark:focus:border-[#0A84FF]"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    autoFocus
                    placeholder={t.auth.emailPlaceholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#1F2430]/80 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#232836] focus:border-[#2563EB] dark:focus:border-[#0A84FF]"
                  />
                </div>

                {emailMode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8]"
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
                          className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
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
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#1F2430]/80 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#232836] focus:border-[#2563EB] dark:focus:border-[#0A84FF]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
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
                  <p className="text-xs text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                {notice && (
                  <p className="text-xs text-[#16A34A] dark:text-[#4ADE80] bg-[#F0FDF4] dark:bg-[#16A34A]/15 border border-[#16A34A]/20 rounded-xl px-3 py-2">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={anyLoading}
                  className="w-full px-5 py-3 text-sm font-semibold text-white bg-[#14171F] dark:bg-[#0A84FF] hover:bg-[#1E293B] dark:hover:bg-[#2593FF] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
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
                      className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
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
                      className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                    >
                      {emailMode === 'reset'
                        ? t.auth.backToSignIn
                        : t.auth.switchToSignIn}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
