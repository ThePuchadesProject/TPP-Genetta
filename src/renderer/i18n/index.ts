import type { LocaleCode } from '../../shared/types.js';
import es from './locales/es.json';
import caValencia from './locales/ca-valencia.json';
import ca from './locales/ca.json';
import eu from './locales/eu.json';
import gl from './locales/gl.json';
import enUs from './locales/en-US.json';
import enGb from './locales/en-GB.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import it from './locales/it.json';
import pt from './locales/pt.json';
import ptBr from './locales/pt-BR.json';
import nl from './locales/nl.json';
import pl from './locales/pl.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import zhCn from './locales/zh-CN.json';
import ar from './locales/ar.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';

type Messages = Record<string, string>;

const DICTIONARIES: Record<LocaleCode, Messages> = {
  es,
  'ca-valencia': caValencia,
  ca,
  eu,
  gl,
  'en-US': enUs,
  'en-GB': enGb,
  fr,
  de,
  it,
  pt,
  'pt-BR': ptBr,
  nl,
  pl,
  ja,
  ko,
  'zh-CN': zhCn,
  ar,
  ru,
  tr,
};

const fallbackDict: Messages = enGb;

export function createTranslator(locale: LocaleCode) {
  const dict = DICTIONARIES[locale] ?? fallbackDict;
  return function t(key: string, params?: Record<string, string | number>): string {
    let text = dict[key] ?? fallbackDict[key] ?? key;
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        text = text.replaceAll(`{${name}}`, String(value));
      }
    }
    return text;
  };
}
