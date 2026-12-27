import type { OutreachChannel } from '@/types'
import { LANGUAGE_INSTRUCTION, type LeadLanguage } from '@/lib/lead-language'

// Media sohalardagi lidga birinchi xabar sotuv matni emas, shu savol bo'ladi.
// Ma'nosi o'zgarib ketmasligi uchun tarjimalar tayyor beriladi.
const FIRST_QUESTION: Record<LeadLanguage, string> = {
  uz: "Videolaringizni boshqa tilga o'girganmisiz, eng qiyin joyi nima?",
  ru: 'Вы когда-нибудь переводили свои видео на другой язык? Что было самым сложным?',
  en: 'Have you ever translated your videos into another language? What was the hardest part?',
  kk: 'Видеоларыңызды басқа тілге аударып көрдіңіз бе? Ең қиын жері не болды?',
  tr: 'Videolarınızı hiç başka bir dile çevirdiniz mi? En zor kısmı neydi?',
  az: 'Videolarınızı heç başqa dilə tərcümə etmisiniz? Ən çətin tərəfi nə olub?',
}

const CHANNEL_FORMAT: Record<OutreachChannel, string> = {
  email: `- "subject": qisqa, savolga oid, reklamasiz mavzu.
- "body": salomlashish, savol va imzo.
- Har doim JSON formatida qaytaring: {"subject": "...", "body": "..."}`,
  linkedin: `- "connection_request": MAKSIMAL 300 belgi — salomlashish va savol.
- "dm": connection qabul qilingach yuboriladigan xabar — qisqa minnatdorchilik va savol.
- Har doim JSON formatida qaytaring: {"connection_request": "...", "dm": "..."}`,
  telegram: '- Har doim JSON formatida qaytaring: {"message": "..."}',
  instagram: '- Har doim JSON formatida qaytaring: {"message": "..."}',
}

export function buildFirstQuestionPrompt(
  channel: OutreachChannel,
  language: LeadLanguage,
  toneInstruction: string,
  signerName: string,
): string {
  const languageInstruction = LANGUAGE_INSTRUCTION[language]

  return `Vazifangiz: video bilan ishlaydigan odam yoki kompaniyaga birinchi xabarni yozish. Bu SOTUV XABARI EMAS — maqsad faqat uning tajribasini so'rash.

MAJBURIY TIL QOIDASI: ${languageInstruction} Boshqa tilda birorta so'z ham yozmang — bu qoida hamma narsadan ustun.

Qoidalar:
- Xabarda aynan shu savol so'zma-so'z bo'lsin: "${FIRST_QUESTION[language]}"
- Savoldan oldin FAQAT qisqa salomlashish bo'lsin, boshqa kirish gapi yozmang. Savoldan keyin yangi gap qo'shmang${channel === 'email' ? ' (imzodan tashqari)' : ''}.
- Xizmat, mahsulot, narx, taklif, havola yoki qo'ng'iroq/uchrashuv haqida YOZMANG — qo'shimcha ma'lumotda ular bo'lsa ham.
- Mijoz haqida bilmagan narsangizni to'qimang (masalan, "videolaringizni ko'rdim" yoki "kontentingiz yoqdi" demang).
- ${toneInstruction}
${channel === 'email' ? `- Email oxirida imzo sifatida ANIQ "${signerName}" nomini yozing.\n` : ''}- Matnda HECH QACHON kvadrat qavsli placeholder ("[Ismingiz]", "[Your Name]", "[Ваше имя]" va h.k.) qoldirmang.
${CHANNEL_FORMAT[channel]}
- ${languageInstruction}`
}
