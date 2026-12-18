import { useI18n } from '../i18n/translations';

export function LanguageSwitch({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.header.languageLabel}
      className="inline-flex items-center p-0.5 liquid-subcard rounded-lg"
    >
      <button
        type="button"
        onClick={() => setLang('bn')}
        className={`${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
        } font-medium rounded-[6px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          lang === 'bn'
            ? 'bg-white dark:bg-[#2C313F] text-[#1D1D1F] dark:text-white shadow-xs'
            : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
        }`}
      >
        বাংলা
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
        } font-medium rounded-[6px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          lang === 'en'
            ? 'bg-white dark:bg-[#2C313F] text-[#1D1D1F] dark:text-white shadow-xs'
            : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
        }`}
      >
        English
      </button>
    </div>
  );
}
