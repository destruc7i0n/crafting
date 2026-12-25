import { useCallback, useEffect } from "react";

import { useLocaleStore } from "@/stores/locale";

import { translate, type TranslationKey } from "@/lib/i18n/messages";

export const useI18n = () => {
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);

  useEffect(() => {
    document.documentElement.lang = locale === "zh_tw" ? "zh-TW" : "en";
  }, [locale]);

  const t = useCallback(
    (key: TranslationKey, values?: Record<string, string | number>) =>
      translate(locale, key, values),
    [locale],
  );

  return { locale, setLocale, t };
};
