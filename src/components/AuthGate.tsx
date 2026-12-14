import { useState } from 'react';
import { BookOpenCheck, LogIn, PieChart, ShieldCheck, Wallet } from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { useI18n } from '../i18n/translations';
import { LanguageSwitch } from './LanguageSwitch';

export function AuthGate() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (
        code.includes('popup-closed-by-user') ||
        code.includes('cancelled-popup-request') ||
        msg.includes('popup-closed-by-user')
      ) {
        setError(t.auth.popupClosed);
      } else if (
        code.includes('popup-blocked') ||
        msg.includes('popup-blocked')
      ) {
        setError(t.auth.popupBlocked);
      } else {
        setError(t.auth.signInError);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden scroll-touch bg-[#F4F6FA] flex flex-col justify-between">
      <header className="sticky top-0 z-20 bg-[#F4F6FA]/85 backdrop-blur-xl border-b border-black/[0.05]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#14171F] flex items-center justify-center text-white">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#0F172A]">
              {t.brand}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSignIn}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#14171F] hover:bg-[#1E293B] disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            {loading ? t.auth.signingIn : t.auth.signIn}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-5xl mx-auto px-6 py-12 w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <LanguageSwitch />
            </div>

            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-[1.12] [text-wrap:balance]">
              {t.auth.heroTitle}
            </h1>

            <p className="text-base sm:text-lg text-[#64748B] leading-relaxed max-w-xl">
              {t.auth.heroSubtitle}
            </p>

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-base font-medium text-white bg-[#14171F] hover:bg-[#1E293B] disabled:opacity-60 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <LogIn className="w-5 h-5" aria-hidden="true" />
                {loading ? t.auth.wait : t.auth.continueWithGoogle}
              </button>
            </div>

            {error && (
              <p className="text-sm text-[#EF4444] bg-white border border-[#EF4444]/20 rounded-2xl px-4 py-3 max-w-md">
                {error}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-black/[0.04] rounded-[24px] p-7 shadow-[0_8px_30px_rgba(15,23,42,0.04)] space-y-6">
            <h2 className="text-base font-semibold text-[#0F172A] border-b border-black/[0.05] pb-3.5">
              {t.auth.featuresHeading}
            </h2>
            <ul className="space-y-5">
              <li className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {t.auth.features.quickEntryTitle}
                  </p>
                  <p className="text-sm text-[#64748B] mt-0.5 leading-relaxed">
                    {t.auth.features.quickEntryDesc}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0">
                  <PieChart className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {t.auth.features.analyticsTitle}
                  </p>
                  <p className="text-sm text-[#64748B] mt-0.5 leading-relaxed">
                    {t.auth.features.analyticsDesc}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-full bg-[#F3E8FF] text-[#7C3AED] flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {t.auth.features.budgetTitle}
                  </p>
                  <p className="text-sm text-[#64748B] mt-0.5 leading-relaxed">
                    {t.auth.features.budgetDesc}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-full bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {t.auth.features.cloudTitle}
                  </p>
                  <p className="text-sm text-[#64748B] mt-0.5 leading-relaxed">
                    {t.auth.features.cloudDesc}
                  </p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </main>

      <footer className="border-t border-black/[0.05] bg-white/60 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-5xl mx-auto px-6 py-4 text-xs text-[#64748B] flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <span>{t.auth.footerLeft}</span>
          <span>{t.auth.footerRight}</span>
        </div>
      </footer>
    </div>
  );
}
