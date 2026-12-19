import { LanguagesIcon } from "lucide-react";

import { useI18n } from "@/hooks/use-i18n";
import { localeLabels, supportedLocales, type Locale } from "@/lib/i18n/messages";

export const LanguageSelect = () => {
  const { locale, setLocale, t } = useI18n();

  return (
    <label className="border-header-foreground/20 hover:bg-header-foreground/10 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-sm font-medium transition-colors">
      <LanguagesIcon size={16} />
      <span className="sr-only">{t("language.label")}</span>
      <select
        aria-label={t("language.label")}
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        className="bg-transparent text-inherit outline-none"
      >
        {supportedLocales.map((supportedLocale) => (
          <option key={supportedLocale} value={supportedLocale} className="bg-background text-foreground">
            {localeLabels[supportedLocale]}
          </option>
        ))}
      </select>
    </label>
  );
};
