import britishFlag from "./assets/flags/gb.svg?no-inline";
import russianFlag from "./assets/flags/ru.svg?no-inline";
import { russian } from "./russian";

export const interfaceLanguages = [
  {
    locale: "en-GB",
    nativeName: "English",
    displayName: "English",
    flag: britishFlag,
    messages: {},
  },
  {
    locale: "ru-RU",
    nativeName: "Русский",
    displayName: "Russian",
    flag: russianFlag,
    messages: russian,
  },
] as const;
export type InterfaceLocale = (typeof interfaceLanguages)[number]["locale"];
export const defaultLocale: InterfaceLocale = "en-GB";

export function interfaceLanguage(locale: unknown) {
  return (
    interfaceLanguages.find((language) => language.locale === locale) ??
    interfaceLanguages[0]
  );
}
