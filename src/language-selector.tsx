import { interfaceLanguages, type InterfaceLocale } from "./languages";
import { useInterfaceText } from "./i18n";

export function LanguageSelector({
  value,
  onChange,
}: {
  value: InterfaceLocale;
  onChange: (locale: InterfaceLocale) => void;
}) {
  const t = useInterfaceText();
  return (
    <fieldset className="language-picker">
      <legend>{t("Interface language")}</legend>
      <div className="language-options">
        {interfaceLanguages.map((language) => (
          <label key={language.locale} className="language-option">
            <img src={language.flag} alt="" width="30" />
            <span lang={language.locale}>{language.nativeName}</span>
            <input
              type="radio"
              name="interface-language"
              value={language.locale}
              checked={language.locale === value}
              onChange={() => onChange(language.locale)}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
