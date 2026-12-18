import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  MailCheck,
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
import { glassBadgeStyle } from '../utils/glassBadge';

export type CloudAuthIntent = 'signup' | 'login';

interface CloudAuthModalProps {
  mode: CloudAuthIntent | null;
  onClose: () => void;
  pendingVerificationUser?: User | null;
  onAuthSuccess: () => void;
  onSignOutPending?: () => Promise<void>;
}

function GoogleMark() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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

export function CloudAuthModal({
  mode,
  onClose,
  pendingVerificationUser = null,
  onAuthSuccess,
  onSignOutPending,
}: CloudAuthModalProps) {
  const { t } = useI18n();
  const [intent, setIntent] = useState<CloudAuthIntent>(mode ?? 'signup');
  const [step, setStep] = useState<'choose' | 'email' | 'reset'>('choose');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setIntent(mode);
    setStep('choose');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setError(null);
    setNotice(null);
  }, [mode]);

  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onClose]);

  if (!mode || typeof document === 'undefined') return null;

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

  const handleGoogleConnect = async () => {
    setGoogleLoading(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithGoogle();
      onAuthSuccess();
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
    if (step !== 'reset' && password.length < 6) {
      setError(t.auth.errWeakPassword);
      return;
    }

    setEmailLoading(true);
    try {
      if (step === 'reset') {
        await resetPasswordWithEmail(email);
        setNotice(t.auth.resetSent);
        setStep('email');
      } else if (intent === 'signup') {
        const cred = await registerWithEmail('', email, password);
        if (cred.user.emailVerified) {
          onAuthSuccess();
        }
      } else {
        const cred = await signInWithEmail(email, password);
        if (cred.user.emailVerified) {
          onAuthSuccess();
        }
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
        onAuthSuccess();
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

  const headerTitle = pendingVerificationUser
    ? t.auth.verifyTitle
    : step === 'reset'
      ? t.auth.forgotPassword
      : step === 'email'
        ? intent === 'signup'
          ? t.auth.signUpWithEmailBtn
          : t.auth.logInWithEmailBtn
        : intent === 'signup'
          ? t.settings.signInBtn
          : t.settings.logInBtn;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget && !anyLoading) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[400px] liquid-modal rounded-[28px] p-5 sm:p-6 space-y-5 shadow-[0_24px_60px_rgba(15,23,42,0.28)] dark:shadow-[0_28px_70px_rgba(0,0,0,0.7)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {!pendingVerificationUser && step !== 'choose' && (
              <button
                type="button"
                disabled={anyLoading}
                onClick={() => {
                  setStep(step === 'reset' ? 'email' : 'choose');
                  setError(null);
                  setNotice(null);
                }}
                aria-label={t.modal.backBtn}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#475569] dark:text-[#94A3B8] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F5F5F7] truncate">
              {headerTitle}
            </h2>
          </div>

          <button
            type="button"
            disabled={anyLoading}
            onClick={onClose}
            aria-label={t.modal.close}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pending Email Verification View */}
        {pendingVerificationUser ? (
          <div className="space-y-4 text-center">
            <div
              className="w-12 h-12 mx-auto rounded-2xl liquid-icon-badge flex items-center justify-center"
              style={glassBadgeStyle('#2563EB', '#DBEAFE')}
              aria-hidden="true"
            >
              <MailCheck className="w-6 h-6" strokeWidth={1.9} />
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] break-all">
                {pendingVerificationUser.email}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                {t.auth.verifyDesc}
              </p>
            </div>

            {error && (
              <p className="text-xs text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3 py-2 text-left">
                {error}
              </p>
            )}

            {notice && (
              <p className="text-xs text-[#16A34A] dark:text-[#4ADE80] bg-[#F0FDF4] dark:bg-[#16A34A]/15 border border-[#16A34A]/20 rounded-xl px-3 py-2 text-left">
                {notice}
              </p>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleCheckVerified}
                disabled={verifyLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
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

            {onSignOutPending && (
              <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] flex justify-center">
                <button
                  type="button"
                  onClick={() => void onSignOutPending()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF4444] dark:text-[#F87171] hover:underline cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.auth.useAnotherAccount}</span>
                </button>
              </div>
            )}
          </div>
        ) : step === 'choose' ? (
          /* Step 1: Two Options Popup — Google Connect & Email Sign Up / Log In */
          <div className="space-y-3">
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {t.auth.chooseMethodSubtitle}
            </p>

            {/* Option 1: Google Connect */}
            <button
              type="button"
              onClick={() => void handleGoogleConnect()}
              disabled={anyLoading}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 liquid-subcard hover:brightness-[0.98] dark:hover:brightness-110 disabled:opacity-60 rounded-2xl transition-all cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#232836] shadow-xs border border-black/[0.05] dark:border-white/[0.08] flex items-center justify-center shrink-0">
                  <GoogleMark />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                    {googleLoading ? t.auth.signingIn : t.auth.googleConnectBtn}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    {t.auth.googleConnectDesc}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-4 h-4 text-[#94A3B8] shrink-0"
                aria-hidden="true"
              />
            </button>

            {/* Option 2: Sign Up / Log In with Email */}
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setError(null);
                setNotice(null);
              }}
              disabled={anyLoading}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 liquid-subcard hover:brightness-[0.98] dark:hover:brightness-110 disabled:opacity-60 rounded-2xl transition-all cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl liquid-icon-badge flex items-center justify-center shrink-0"
                  style={glassBadgeStyle('#007AFF', '#DBEAFE')}
                  aria-hidden="true"
                >
                  <Mail className="w-5 h-5" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F5F5F7] truncate">
                    {intent === 'signup'
                      ? t.auth.signUpWithEmailBtn
                      : t.auth.logInWithEmailBtn}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    {intent === 'signup'
                      ? t.auth.signUpWithEmailDesc
                      : t.auth.logInWithEmailDesc}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-4 h-4 text-[#94A3B8] shrink-0"
                aria-hidden="true"
              />
            </button>

            {error && (
              <p className="text-xs text-[#EF4444] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#EF4444]/15 border border-[#EF4444]/20 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <div className="pt-1 text-center">
              <button
                type="button"
                disabled={anyLoading}
                onClick={() => {
                  setIntent((prev) => (prev === 'signup' ? 'login' : 'signup'));
                  setError(null);
                  setNotice(null);
                }}
                className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                {intent === 'signup'
                  ? t.auth.switchToSignIn
                  : t.auth.switchToSignUp}
              </button>
            </div>
          </div>
        ) : (
          /* Step 2: Email & Password Form */
          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="modal-auth-email"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
              >
                {t.auth.emailLabel}
              </label>
              <input
                id="modal-auth-email"
                type="email"
                autoComplete="email"
                required
                autoFocus
                placeholder={t.auth.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#1F2430]/80 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#232836] focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
              />
            </div>

            {step !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="modal-auth-password"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8]"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  {intent === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setStep('reset');
                        setError(null);
                        setNotice(null);
                      }}
                      className="text-[11px] font-medium text-[#007AFF] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      {t.auth.forgotPassword}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="modal-auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      intent === 'signup' ? 'new-password' : 'current-password'
                    }
                    required
                    minLength={6}
                    placeholder={t.auth.passwordPlaceholder}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#0F172A] dark:text-[#F5F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] bg-white/75 dark:bg-[#1F2430]/80 border border-black/[0.08] dark:border-white/[0.1] rounded-xl focus:outline-none focus:bg-white dark:focus:bg-[#232836] focus:border-[#007AFF] dark:focus:border-[#0A84FF]"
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
              className="w-full px-5 py-3 text-sm font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#2593FF] disabled:opacity-60 rounded-2xl shadow-[0_6px_16px_rgba(0,122,255,0.28)] transition-colors cursor-pointer"
            >
              {emailLoading
                ? t.auth.wait
                : step === 'reset'
                  ? t.auth.sendResetBtn
                  : intent === 'signup'
                    ? t.auth.createAccountBtn
                    : t.settings.logInBtn}
            </button>

            <div className="text-center pt-0.5">
              {step === 'reset' ? (
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                >
                  {t.auth.backToSignIn}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIntent((prev) =>
                      prev === 'signup' ? 'login' : 'signup'
                    );
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                >
                  {intent === 'signup'
                    ? t.auth.switchToSignIn
                    : t.auth.switchToSignUp}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
