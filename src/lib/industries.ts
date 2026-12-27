// UniDub (dublyaj) uchun media sohalar. `label` DB'da (leads.industry) erkin matn
// sifatida saqlanadi va filtrlarda aynan solishtiriladi — ekranda esa
// `Industries.<key>` tarjimasi ko'rsatiladi.
export const MEDIA_INDUSTRIES = [
  { key: 'kino_studiya', label: 'Kino studiya' },
  { key: 'kino_kompaniya', label: 'Kino kompaniya' },
  { key: 'bloger', label: 'Bloger' },
  { key: 'montajchi', label: 'Montajchi' },
] as const

export type MediaIndustryKey = (typeof MEDIA_INDUSTRIES)[number]['key']

// OSM faqat jismoniy joylarni saqlaydi — bloger va montajchi uchun teg yo'q,
// bunday lidlar faqat qo'lda ("Yangi lid") qo'shiladi.
const NOT_IN_OSM: readonly string[] = ['bloger', 'montajchi']

export function isSearchableInOsm(industryKey: string): boolean {
  return !NOT_IN_OSM.includes(industryKey)
}

export function mediaIndustryKey(industry: string | null | undefined): MediaIndustryKey | null {
  return MEDIA_INDUSTRIES.find((i) => i.label === industry)?.key ?? null
}
