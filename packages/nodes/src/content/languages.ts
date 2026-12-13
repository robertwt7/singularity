/** Languages the Live Translator offers: a translation code, a speech-recognition locale, and names. */
export interface Language {
  /** BCP 47 code the Translator API takes. */
  code: string
  /** Locale for speech recognition and synthesis. */
  locale: string
  name: string
  native: string
}

export const LANGUAGES: Language[] = [
  { code: 'en', locale: 'en-US', name: 'English', native: 'English' },
  { code: 'es', locale: 'es-ES', name: 'Spanish', native: 'Español' },
  { code: 'fr', locale: 'fr-FR', name: 'French', native: 'Français' },
  { code: 'de', locale: 'de-DE', name: 'German', native: 'Deutsch' },
  { code: 'it', locale: 'it-IT', name: 'Italian', native: 'Italiano' },
  { code: 'pt', locale: 'pt-BR', name: 'Portuguese', native: 'Português' },
  { code: 'nl', locale: 'nl-NL', name: 'Dutch', native: 'Nederlands' },
  { code: 'pl', locale: 'pl-PL', name: 'Polish', native: 'Polski' },
  { code: 'tr', locale: 'tr-TR', name: 'Turkish', native: 'Türkçe' },
  { code: 'ru', locale: 'ru-RU', name: 'Russian', native: 'Русский' },
  { code: 'uk', locale: 'uk-UA', name: 'Ukrainian', native: 'Українська' },
  { code: 'ar', locale: 'ar-SA', name: 'Arabic', native: 'العربية' },
  { code: 'hi', locale: 'hi-IN', name: 'Hindi', native: 'हिन्दी' },
  { code: 'id', locale: 'id-ID', name: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'vi', locale: 'vi-VN', name: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'th', locale: 'th-TH', name: 'Thai', native: 'ไทย' },
  { code: 'ja', locale: 'ja-JP', name: 'Japanese', native: '日本語' },
  { code: 'ko', locale: 'ko-KR', name: 'Korean', native: '한국어' },
  { code: 'zh', locale: 'zh-CN', name: 'Chinese (Simplified)', native: '中文' },
]

export const findLanguage = (code: string) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]
