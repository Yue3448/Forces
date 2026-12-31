import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { InterfaceLocaleContext, translator } from "./i18n";
import { LanguageSelector } from "./language-selector";
import { interfaceLanguage, interfaceLanguages } from "./languages";
import { defaults } from "./integrations";

test("older or unsupported interface preferences resolve to English independently of draft language", () => {
  expect(interfaceLanguage(undefined).locale).toBe("en-GB");
  expect(interfaceLanguage("de-DE").locale).toBe("en-GB");
  expect(interfaceLanguage("ru-RU").nativeName).toBe("Русский");
  expect(defaults.language).toBe("Python");
});

test("offers both native names as one labelled radio group in either interface language", () => {
  expect(interfaceLanguages.map(({ locale }) => locale)).toEqual([
    "en-GB",
    "ru-RU",
  ]);
  for (const { locale } of interfaceLanguages) {
    const markup = renderToStaticMarkup(
      <InterfaceLocaleContext.Provider value={locale}>
        <LanguageSelector value={locale} onChange={() => {}} />
      </InterfaceLocaleContext.Provider>,
    );
    expect(markup).toContain(
      locale === "ru-RU"
        ? "<legend>Язык интерфейса</legend>"
        : "<legend>Interface language</legend>",
    );
    expect(markup).toContain('lang="en-GB">English</span>');
    expect(markup).toContain('lang="ru-RU">Русский</span>');
    const radios = markup.match(/<input[^>]+>/g) ?? [];
    expect(radios).toHaveLength(2);
    expect(
      radios.every(
        (tag) =>
          tag.includes('type="radio"') &&
          tag.includes('name="interface-language"'),
      ),
    ).toBe(true);
    expect(radios.filter((tag) => tag.includes("checked"))).toEqual([
      expect.stringContaining('value="' + locale + '"'),
    ]);
  }
});

test("keeps inserted values literal when translating a message", () => {
  const values = { key: "Ctrl+S", action: "$& {key}" };
  expect(translator("ru-RU")("{key} is used by {action}", values)).toBe(
    "Ctrl+S уже назначено действию «$& {key}»",
  );
});
