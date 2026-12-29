"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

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

const STORAGE_KEY = "thron_locale_manual_v1";

interface LocaleCurrencyContextValue {
  country: CountryProfile;
  currency: CurrencyConfig;
  language: string;
  isManual: boolean;
  setManualCountry: (countryCode: string) => void;
  setManualCurrency: (currencyCode: string) => void;
  setManualLanguage: (langCode: string) => void;
  resetToAuto: () => void;
  convertFromXof: (amountXof: number) => number;
  formatPrice: (amountXof: number) => string;
}

const DEFAULT_COUNTRY = SUPPORTED_COUNTRIES[0]; // BJ
const DEFAULT_CURRENCY = SUPPORTED_CURRENCIES.XOF;

const LocaleCurrencyContext = createContext<LocaleCurrencyContextValue>({
  country: DEFAULT_COUNTRY,
  currency: DEFAULT_CURRENCY,
  language: "FR",
  isManual: false,
  setManualCountry: () => {},
  setManualCurrency: () => {},
  setManualLanguage: () => {},
  resetToAuto: () => {},
  convertFromXof: (v) => v,
  formatPrice: (v) => `${Math.round(v).toLocaleString("fr-FR")} F CFA`,
});

function findCountry(code: string): CountryProfile {
  return SUPPORTED_COUNTRIES.find((c) => c.code === code.toUpperCase()) || DEFAULT_COUNTRY;
}

export const LocaleCurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [countryCode, setCountryCode] = useState<string>("BJ");
  const [currencyCode, setCurrencyCode] = useState<string>("XOF");
  const [language, setLanguage] = useState<string>("FR");
  const [isManual, setIsManual] = useState<boolean>(false);

  const detectAutomatically = () => {
    fetch("/api/geo")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.success || !data.countryCode) return;
        const found = findCountry(data.countryCode);
        setCountryCode(found.code);
        setCurrencyCode(found.defaultCurrency);
        setLanguage(found.defaultLanguage || data.detectedLanguage || "FR");
        setIsManual(false);
      })
      .catch(() => {
        // Fallback silencieux sur Bénin / XOF / FR
      });
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.manual) {
          if (parsed.countryCode) setCountryCode(parsed.countryCode);
          if (parsed.currencyCode && SUPPORTED_CURRENCIES[parsed.currencyCode]) {
            setCurrencyCode(parsed.currencyCode);
          }
          if (parsed.language) setLanguage(parsed.language);
          setIsManual(true);
          return; // Le choix manuel prend strictement le dessus sur la détection auto
        }
      }
    } catch {
      // ignore storage errors
    }
    detectAutomatically();
  }, []);

  const persistManual = (nextCountry: string, nextCurrency: string, nextLang: string) => {
    setIsManual(true);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          manual: true,
          countryCode: nextCountry,
          currencyCode: nextCurrency,
          language: nextLang,
        })
      );
    } catch {
      // ignore
    }
  };

  const setManualCountry = (code: string) => {
    const found = findCountry(code);
    setCountryCode(found.code);
    setCurrencyCode(found.defaultCurrency);
    setLanguage(found.defaultLanguage);
    persistManual(found.code, found.defaultCurrency, found.defaultLanguage);
  };

  const setManualCurrency = (code: string) => {
    if (!SUPPORTED_CURRENCIES[code]) return;
    setCurrencyCode(code);
    persistManual(countryCode, code, language);
  };

  const setManualLanguage = (langCode: string) => {
    setLanguage(langCode);
    persistManual(countryCode, currencyCode, langCode);
  };

  const resetToAuto = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setIsManual(false);
    detectAutomatically();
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

    return {
      country,
      currency,
      language,
      isManual,
      setManualCountry,
      setManualCurrency,
      setManualLanguage,
      resetToAuto,
      convertFromXof,
      formatPrice,
    };
  }, [country, currency, language, isManual]);

  return (
    <LocaleCurrencyContext.Provider value={value}>
      {children}
    </LocaleCurrencyContext.Provider>
  );
};

export function useLocaleCurrency() {
  return useContext(LocaleCurrencyContext);
}
