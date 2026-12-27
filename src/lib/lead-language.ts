import { isLocale, type Locale } from '@/i18n/config'

// Lid tili (leads.message_language) — uz/ru/en/kk/tr/az kodi sifatida saqlanadi.
export type LeadLanguage = Locale

const FALLBACK_LANGUAGE: LeadLanguage = 'uz'

// Kodga o'tishdan oldin saqlangan lidlardagi eski qiymatlar.
const LEGACY_LANGUAGES: Record<string, LeadLanguage> = {
  "O'zbek": 'uz',
  Rus: 'ru',
  Ingliz: 'en',
}

const COUNTRY_LANGUAGES: Record<string, LeadLanguage> = {
  uz: 'uz',
  ru: 'ru',
  by: 'ru',
  kg: 'ru',
  tj: 'ru',
  kz: 'kk',
  tr: 'tr',
  az: 'az',
}

export function normalizeLeadLanguage(value: unknown): LeadLanguage | null {
  if (typeof value !== 'string') return null
  return isLocale(value) ? value : (LEGACY_LANGUAGES[value] ?? null)
}

// Ro'yxatda yo'q davlatlar uchun ingliz tili.
export function languageFromCountry(countryCode: string | null | undefined): LeadLanguage | null {
  if (!countryCode) return null
  return COUNTRY_LANGUAGES[countryCode.toLowerCase()] ?? 'en'
}

// Davlat telefon kodidan aniqlanadi. Kodsiz mahalliy raqam ("90 123 45 67")
// Turkiya (+90) deb o'qilmasligi uchun raqamning to'liq uzunligi tekshiriladi.
export function languageFromPhone(phone: string | null | undefined): LeadLanguage | null {
  const first = phone?.split(/[;,/]/)[0].trim()
  if (!first) return null
  const digits = first.replace(/\D/g, '').replace(/^00/, '')

  if (/^998\d{9}$/.test(digits)) return 'uz'
  if (/^7[67]\d{9}$/.test(digits)) return 'kk'
  if (/^(7\d{10}|375\d{9}|996\d{9}|992\d{9})$/.test(digits)) return 'ru'
  if (/^90\d{10}$/.test(digits)) return 'tr'
  if (/^994\d{9}$/.test(digits)) return 'az'
  if (first.startsWith('+') && digits.length >= 10 && !/^(998|7|375|996|992|90|994)/.test(digits)) return 'en'
  return null
}

// Qo'lda tanlangan til ustun, keyin davlat (qidirilgan shahar yoki telefon kodi).
export function resolveLeadLanguage(lead: {
  message_language?: string | null
  phone?: string | null
  country_code?: string | null
}): LeadLanguage {
  return (
    normalizeLeadLanguage(lead.message_language) ??
    languageFromCountry(lead.country_code) ??
    languageFromPhone(lead.phone) ??
    FALLBACK_LANGUAGE
  )
}

export const LANGUAGE_INSTRUCTION: Record<LeadLanguage, string> = {
  uz: "Javobni FAQAT o'zbek tilida yoz.",
  ru: 'Javobni FAQAT rus tilida yoz.',
  en: 'Javobni FAQAT ingliz tilida yoz.',
  kk: 'Javobni FAQAT qozoq tilida (kirill yozuvida) yoz.',
  tr: 'Javobni FAQAT turk tilida yoz.',
  az: 'Javobni FAQAT ozarbayjon tilida (lotin yozuvida) yoz.',
}
