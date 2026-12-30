"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { applyDomLocaleAndCurrency } from "./i18nDomEngine";

export interface CountryProfile {
  code: string;
  name: string;
  flag: string;
  defaultLanguage: string;
  defaultCurrency: string;
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  rateFromXof: number; // 1 XOF (F CFA) = rateFromXof unités de cette devise
  decimals: number;
}

export const SUPPORTED_COUNTRIES: CountryProfile[] = [
  { code: "BJ", name: "Bénin", flag: "🇧🇯", defaultLanguage: "FR", defaultCurrency: "XOF" },
  { code: "TG", name: "Togo", flag: "🇹🇬", defaultLanguage: "FR", defaultCurrency: "XOF" },
  { code: "CI", name: "Côte d'Ivoire", flag: "🇨🇮", defaultLanguage: "FR", defaultCurrency: "XOF" },
  { code: "SN", name: "Sénégal", flag: "🇸🇳", defaultLanguage: "FR", defaultCurrency: "XOF" },
  { code: "BF", name: "Burkina Faso", flag: "🇧🇫", defaultLanguage: "FR", defaultCurrency: "XOF" },
  { code: "CM", name: "Cameroun", flag: "🇨🇲", defaultLanguage: "FR", defaultCurrency: "XAF" },
  { code: "GA", name: "Gabon", flag: "🇬🇦", defaultLanguage: "FR", defaultCurrency: "XAF" },
  { code: "NG", name: "Nigeria", flag: "🇳🇬", defaultLanguage: "EN", defaultCurrency: "NGN" },
  { code: "GH", name: "Ghana", flag: "🇬🇭", defaultLanguage: "EN", defaultCurrency: "GHS" },
  { code: "FR", name: "France", flag: "🇫🇷", defaultLanguage: "FR", defaultCurrency: "EUR" },
  { code: "BE", name: "Belgique", flag: "🇧🇪", defaultLanguage: "FR", defaultCurrency: "EUR" },
  { code: "CH", name: "Suisse", flag: "🇨🇭", defaultLanguage: "FR", defaultCurrency: "CHF" },
  { code: "CA", name: "Canada", flag: "🇨🇦", defaultLanguage: "FR", defaultCurrency: "CAD" },
  { code: "US", name: "États-Unis", flag: "🇺🇸", defaultLanguage: "EN", defaultCurrency: "USD" },
  { code: "GB", name: "Royaume-Uni", flag: "🇬🇧", defaultLanguage: "EN", defaultCurrency: "GBP" },
  { code: "MA", name: "Maroc", flag: "🇲🇦", defaultLanguage: "FR", defaultCurrency: "MAD" },
];

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  XOF: { code: "XOF", symbol: "F CFA", name: "Franc CFA (BCEAO)", rateFromXof: 1, decimals: 0 },
  XAF: { code: "XAF", symbol: "F CFA", name: "Franc CFA (BEAC)", rateFromXof: 1, decimals: 0 },
  EUR: { code: "EUR", symbol: "€", name: "Euro", rateFromXof: 1 / 655.957, decimals: 2 },
  USD: { code: "USD", symbol: "$", name: "Dollar US", rateFromXof: 1 / 605, decimals: 2 },
  CAD: { code: "CAD", symbol: "CA$", name: "Dollar Canadien", rateFromXof: 1 / 435, decimals: 2 },
  GBP: { code: "GBP", symbol: "£", name: "Livre Sterling", rateFromXof: 1 / 765, decimals: 2 },
  CHF: { code: "CHF", symbol: "CHF", name: "Franc Suisse", rateFromXof: 1 / 685, decimals: 2 },
  NGN: { code: "NGN", symbol: "₦", name: "Naira Nigérian", rateFromXof: 2.55, decimals: 0 },
  GHS: { code: "GHS", symbol: "GH₵", name: "Cedi Ghanéen", rateFromXof: 0.025, decimals: 2 },
  MAD: { code: "MAD", symbol: "MAD", name: "Dirham Marocain", rateFromXof: 0.0165, decimals: 2 },
};

export const SUPPORTED_LANGUAGES = [
  { code: "FR", label: "Français" },
  { code: "EN", label: "English" },
  { code: "FON", label: "Fɔ̀ngbè" },
  { code: "YOR", label: "Yorùbá" },
  { code: "GUN", label: "Gùngbè" },
];

const TRANSLATIONS: Record<string, Record<string, string>> = {
  FR: {
    "nav.togoun": "Togoun",
    "nav.tognon": "Tognon",
    "nav.thronhi": "Thronhi",
    "nav.nouyin": "Nouyin",
    "nav.lignee": "Lignée",
    "nav.outils": "Outils",
    "auth.login": "Connexion",
    "auth.register": "S'inscrire",
    "header.subtitle": "communauté mondiale de thron",
    "header.search": "Rechercher publications, produits Thronhi, médias Nouyin...",
    "market.catalog": "Catalogue",
    "market.sell": "Vendre",
    "market.orders": "Commandes",
    "market.rules": "Règles",
    "market.cart": "Panier",
    "common.validate": "Valider",
    "common.auto": "Mode automatique",
    "common.manual": "Mode manuel",
  },
  EN: {
    "nav.togoun": "Togoun",
    "nav.tognon": "Tognon",
    "nav.thronhi": "Thronhi",
    "nav.nouyin": "Nouyin",
    "nav.lignee": "Lignée",
    "nav.outils": "Outils",
    "auth.login": "Sign in",
    "auth.register": "Sign up",
    "header.subtitle": "worldwide thron community",
    "header.search": "Search posts, Thronhi products, Nouyin media...",
    "market.catalog": "Catalog",
    "market.sell": "Sell",
    "market.orders": "Orders",
    "market.rules": "Rules",
    "market.cart": "Cart",
    "common.validate": "Apply",
    "common.auto": "Auto mode",
    "common.manual": "Manual mode",
  },
  FON: {
    "nav.togoun": "Togoun",
    "nav.tognon": "Tognon",
    "nav.thronhi": "Thronhi",
    "nav.nouyin": "Nouyin",
    "nav.lignee": "Lignée",
    "nav.outils": "Outils",
    "auth.login": "Byɔ́ mɛ",
    "auth.register": "Wlán nyǐkɔ",
    "header.subtitle": "gbɛ̀ ɔ́ bí sín thron kplékplé",
    "header.search": "Ba wɛn, nǔxɔtɛn Thronhi, han Nouyin...",
    "market.catalog": "Nǔxɔ́ lɛ",
    "market.sell": "Sà nǔ",
    "market.orders": "Nǔxɔ́xɔ́",
    "market.rules": "Sɛ́n lɛ",
    "market.cart": "Agbǎ",
    "common.validate": "Sɔ́ gbe",
    "common.auto": "Éɖésúnɔ",
    "common.manual": "Alɔtɔn",
  },
  YOR: {
    "nav.togoun": "Togoun",
    "nav.tognon": "Tognon",
    "nav.thronhi": "Thronhi",
    "nav.nouyin": "Nouyin",
    "nav.lignee": "Lignée",
    "nav.outils": "Outils",
    "auth.login": "Wọlé",
    "auth.register": "Forúkọsílẹ̀",
    "header.subtitle": "àwùjọ thron àgbáyé",
    "header.search": "Wá ìfìwéránṣẹ́, ọjà Thronhi, orin Nouyin...",
    "market.catalog": "Àkójọ ọjà",
    "market.sell": "Tà",
    "market.orders": "Ìbéèrè",
    "market.rules": "Òfin",
    "market.cart": "Agbọ̀n",
    "common.validate": "Fọwọ́sí",
    "common.auto": "Aládàáṣe",
    "common.manual": "Àṣàyàn",
  },
  GUN: {
    "nav.togoun": "Togoun",
    "nav.tognon": "Tognon",
    "nav.thronhi": "Thronhi",
    "nav.nouyin": "Nouyin",
    "nav.lignee": "Lignée",
    "nav.outils": "Outils",
    "auth.login": "Biɔ́ mɛ",
    "auth.register": "Kàn nyǐkɔ",
    "header.subtitle": "gbɛ̀ lɛ́ɛpo sín thron kplékplé",
    "header.search": "Dín wɛn, nǔsà Thronhi, han Nouyin...",
    "market.catalog": "Nǔxɔ́ lɛ",
    "market.sell": "Sà nǔ",
    "market.orders": "Nǔxɔ́xɔ́",
    "market.rules": "Osɛ́n lɛ",
    "market.cart": "Agbǎ",
    "common.validate": "Yigbe",
    "common.auto": "Éɖésúnɔ",
    "common.manual": "Alɔtɔn",
  },
};

const STORAGE_KEY = "thron_locale_manual_v2";
const THEME_STORAGE_KEY = "thron_theme_v1";

export type ThemeMode = "light" | "dark";

interface LocaleCurrencyContextValue {
  country: CountryProfile;
  currency: CurrencyConfig;
  language: string;
  isManual: boolean;
  theme: ThemeMode;
  setTheme: (nextTheme: ThemeMode) => void;
  toggleTheme: () => void;
  setManualCountry: (countryCode: string) => void;
  setManualCurrency: (currencyCode: string) => void;
  setManualLanguage: (langCode: string) => void;
  setManualPreferences: (currencyCode: string, langCode: string) => void;
  resetToAuto: () => void;
  convertFromXof: (amountXof: number) => number;
  formatPrice: (amountXof: number) => string;
  t: (key: string, fallback?: string) => string;
}

const DEFAULT_COUNTRY = SUPPORTED_COUNTRIES[0]; // BJ
const DEFAULT_CURRENCY = SUPPORTED_CURRENCIES.XOF;

const LocaleCurrencyContext = createContext<LocaleCurrencyContextValue>({
  country: DEFAULT_COUNTRY,
  currency: DEFAULT_CURRENCY,
  language: "FR",
  isManual: false,
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
  setManualCountry: () => {},
  setManualCurrency: () => {},
  setManualLanguage: () => {},
  setManualPreferences: () => {},
  resetToAuto: () => {},
  convertFromXof: (v) => v,
  formatPrice: (v) => `${Math.round(v).toLocaleString("fr-FR")} F CFA`,
  t: (key, fallback) => TRANSLATIONS.FR[key] || fallback || key,
});

function findCountry(code: string): CountryProfile {
  return SUPPORTED_COUNTRIES.find((c) => c.code === code.toUpperCase()) || DEFAULT_COUNTRY;
}

export const LocaleCurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [countryCode, setCountryCode] = useState<string>("BJ");
  const [currencyCode, setCurrencyCode] = useState<string>("XOF");
  const [language, setLanguage] = useState<string>("FR");
  const [isManual, setIsManual] = useState<boolean>(false);
  const [theme, setThemeState] = useState<ThemeMode>("light");

  // Détecter toujours le pays automatiquement ; appliquer devise/langue auto UNIQUEMENT si mode manuel inactif
  const detectAutomatically = (applyCurrencyAndLang: boolean) => {
    fetch("/api/geo", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.success || !data.countryCode) return;
        const found = findCountry(data.countryCode);
        setCountryCode(found.code);
        if (applyCurrencyAndLang) {
          setCurrencyCode(found.defaultCurrency);
          setLanguage(found.defaultLanguage || data.detectedLanguage || "FR");
          setIsManual(false);
        }
      })
      .catch(() => {
        // Fallback silencieux sur Bénin / XOF / FR
      });
  };

  useEffect(() => {
    let manualLoaded = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.manual) {
          if (parsed.currencyCode && SUPPORTED_CURRENCIES[parsed.currencyCode]) {
            setCurrencyCode(parsed.currencyCode);
          }
          if (parsed.language) {
            setLanguage(parsed.language);
          }
          setIsManual(true);
          manualLoaded = true;
        }
      }
    } catch {
      // ignore storage errors
    }
    // Charger le thème Clair/Sombre persisté
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
      }
    } catch {
      // ignore
    }
    // Le pays est toujours détecté automatiquement, mais le choix manuel devise/langue reste prioritaire
    detectAutomatically(!manualLoaded);
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", theme === "dark");
    }
  }, [theme]);

  const setTheme = (nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language === "EN" ? "en" : "fr";
    }
  }, [language]);

  const persistManual = (nextCurrency: string, nextLang: string) => {
    setIsManual(true);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          manual: true,
          currencyCode: nextCurrency,
          language: nextLang,
        })
      );
    } catch {
      // ignore
    }
  };

  const setManualCountry = (_code: string) => {
    // Le pays est détecté automatiquement et ne peut pas être modifié manuellement
  };

  const setManualCurrency = (code: string) => {
    if (!SUPPORTED_CURRENCIES[code]) return;
    setCurrencyCode(code);
    persistManual(code, language);
  };

  const setManualLanguage = (langCode: string) => {
    setLanguage(langCode);
    persistManual(currencyCode, langCode);
  };

  const setManualPreferences = (nextCurrency: string, nextLang: string) => {
    const validCur = SUPPORTED_CURRENCIES[nextCurrency] ? nextCurrency : currencyCode;
    const validLang = nextLang || language;
    setCurrencyCode(validCur);
    setLanguage(validLang);
    persistManual(validCur, validLang);
  };

  const resetToAuto = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setIsManual(false);
    detectAutomatically(true);
  };

  const country = useMemo(() => findCountry(countryCode), [countryCode]);
  const currency = useMemo(
    () => SUPPORTED_CURRENCIES[currencyCode] || DEFAULT_CURRENCY,
    [currencyCode]
  );

  const value = useMemo<LocaleCurrencyContextValue>(() => {
    const convertFromXof = (amountXof: number) => {
      const converted = amountXof * currency.rateFromXof;
      return currency.decimals === 0 ? Math.round(converted) : Number(converted.toFixed(currency.decimals));
    };

    const formatPrice = (amountXof: number) => {
      const val = convertFromXof(amountXof);
      const formatted = val.toLocaleString(language === "EN" ? "en-US" : "fr-FR", {
        minimumFractionDigits: currency.decimals,
        maximumFractionDigits: currency.decimals,
      });
      if (currency.code === "USD" || currency.code === "GBP" || currency.code === "CAD" || currency.code === "NGN") {
        return `${currency.symbol}${formatted}`;
      }
      return `${formatted} ${currency.symbol}`;
    };

    const t = (key: string, fallback?: string) => {
      return TRANSLATIONS[language]?.[key] || TRANSLATIONS.FR[key] || fallback || key;
    };

    return {
      country,
      currency,
      language,
      isManual,
      theme,
      setTheme,
      toggleTheme,
      setManualCountry,
      setManualCurrency,
      setManualLanguage,
      setManualPreferences,
      resetToAuto,
      convertFromXof,
      formatPrice,
      t,
    };
  }, [country, currency, language, isManual, theme]);

  // Synchronisation automatique et complète du DOM (traduction + conversion de tous les prix FCFA)
  useEffect(() => {
    if (typeof document === "undefined" || !document.body) return;
    let rafId: number | null = null;
    let isApplying = false;

    const run = () => {
      if (isApplying) return;
      isApplying = true;
      try {
        applyDomLocaleAndCurrency(language, currency.code, value.formatPrice);
      } finally {
        isApplying = false;
      }
    };

    run();

    const observer = new MutationObserver(() => {
      if (isApplying) return;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(run);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [language, currency.code, value.formatPrice]);

  return (
    <LocaleCurrencyContext.Provider value={value}>
      {children}
    </LocaleCurrencyContext.Provider>
  );
};

export function useLocaleCurrency() {
  return useContext(LocaleCurrencyContext);
}
