import { createContext, useContext, useMemo } from "react";
import {
  defaultLocale,
  interfaceLanguage,
  type InterfaceLocale,
} from "./languages";

export const InterfaceLocaleContext =
  createContext<InterfaceLocale>(defaultLocale);

export function translator(locale: InterfaceLocale) {
  const messages: Readonly<Record<string, string>> =
    interfaceLanguage(locale).messages;
  return (message: string, values?: Record<string, string | number>) => {
    const text = Object.hasOwn(messages, message) ? messages[message] : message;
    return values
      ? text.replace(/\{(\w+)\}/g, (key, name: string) =>
          String(values[name] ?? key),
        )
      : text;
  };
}

export function useInterfaceLocale() {
  return useContext(InterfaceLocaleContext);
}

export function useInterfaceText() {
  const locale = useInterfaceLocale();
  return useMemo(() => translator(locale), [locale]);
}
