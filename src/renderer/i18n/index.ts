import type { LocaleCode } from '../../shared/types.js';
import es from './locales/es.json';
import caValencia from './locales/ca-valencia.json';
import ca from './locales/ca.json';
import enUs from './locales/en-US.json';
import enGb from './locales/en-GB.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import it from './locales/it.json';
import pt from './locales/pt.json';
import ja from './locales/ja.json';

type Messages = Record<string, string>;

const DICTIONARIES: Record<LocaleCode, Messages> = {
  es,
  'ca-valencia': caValencia,
  ca,
  'en-US': enUs,
  'en-GB': enGb,
  fr,
  de,
  it,
  pt,
  ja,
};

const fallbackDict: Messages = enUs;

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
