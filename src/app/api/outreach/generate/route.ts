import { NextRequest, NextResponse } from 'next/server'
import Anthropic, { APIError } from '@anthropic-ai/sdk'
import { createServerClient } from '@/lib/supabase'
import { getUser } from '@/lib/supabase/server'
import { buildSignerName, TONE_INSTRUCTION, appendSignature } from '@/lib/outreach-email'
import { LANGUAGE_INSTRUCTION, normalizeLeadLanguage, resolveLeadLanguage } from '@/lib/lead-language'
import { mediaIndustryKey } from '@/lib/industries'
import { buildFirstQuestionPrompt } from '@/lib/first-question'
import type { OutreachChannel, OutreachTone } from '@/types'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  try {
    const user = await getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { lead_id, channel, context, language: languageOverride } = await req.json()

    if (!lead_id || !channel) {
      return NextResponse.json({ error: 'lead_id and channel required' }, { status: 400 })
    }

    const db = createServerClient()
    const { data: lead, error } = await db
      .from('leads')
      .select('*')
      .eq('id', lead_id)
      .eq('user_id', user.id)
      .single()

    if (error || !lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    const { data: profile } = await db
      .from('business_profiles')
      .select('owner_name, business_name')
      .eq('user_id', user.id)
      .maybeSingle()

    // Email imzosi uchun ishlatiladi — modelga aniq ism berilmasa, u
    // "[Ismingiz]" kabi to'ldirilmagan placeholder yozib qo'yardi.
    const signerName = buildSignerName(profile, user.email)

    const { data: settings } = await db
      .from('user_settings')
      .select('outreach_tone, signature')
      .eq('user_id', user.id)
      .maybeSingle()

    const tone: OutreachTone = settings?.outreach_tone ?? 'neutral'
    const signature = settings?.signature ?? null
    const toneInstruction = TONE_INSTRUCTION[tone]

    const language = normalizeLeadLanguage(languageOverride) ?? resolveLeadLanguage(lead)

    // Majburiy til ko'rsatmasi — model boshqa tilga "sirg'alib ketmasligi" uchun
    // sistem promptning boshida ham, oxirida ham qat'iy takrorlanadi.
    const languageInstruction = LANGUAGE_INSTRUCTION[language]

    // Modelning "[Ismingiz]", "[Your Name]", "[Ваше имя]" kabi to'ldirilmagan
    // placeholder qoldirishining oldini olish uchun har bir kanal promptida takrorlanadi.
    const noPlaceholderRule =
      '- Matnda HECH QACHON kvadrat qavsli placeholder ("[Ismingiz]", "[Your Name]", "[Ваше имя]" va h.k.) qoldirmang — barcha joylar to\'liq va tayyor matn bo\'lsin.'

    const CHANNEL_LABELS: Record<string, string> = {
      email: 'email',
      linkedin: 'LinkedIn xabar',
      telegram: 'Telegram xabar',
      instagram: 'Instagram DM',
    }

    const systemPromptMap: Record<string, string> = {
      email: `Siz B2B savdo mutaxassisisiz. Vazifangiz: mijozga shaxsiylashtirilgan, qisqa va tabiiy tuyuladigan sovuq email yozish.

MAJBURIY TIL QOIDASI: ${languageInstruction} Boshqa tilda birorta so'z ham yozmang — bu qoida hamma narsadan ustun.

Qoidalar:
- Reklama tilida YOZMANG. ${toneInstruction}
- Birinchi gap diqqatni tortsin — mijozning sohasiga yoki kompaniyasiga aloqador bo'lsin.
- 3-4 qisqa paragraf: muammo/vaziyat → qisqa taklif → CTA.
- CTA yumshoq bo'lsin: "15 daqiqalik qo'ng'iroq", "fikringizni bilsam" kabi.
- Email oxirida imzo qo'ying va imzo sifatida ANIQ "${signerName}" nomini yozing (masalan "Hurmat bilan, ${signerName}" yoki tilga mos analogi).
${noPlaceholderRule}
- Har doim JSON formatida qaytaring: {"subject": "...", "body": "..."}
- ${languageInstruction}`,
      linkedin: `Siz B2B savdo mutaxassisisiz. Vazifangiz: LinkedIn uchun ikkita alohida matn yozish — qisqa connection so'rovi va connection qabul qilingandan keyin yuboriladigan to'liqroq DM xabari.

MAJBURIY TIL QOIDASI: ${languageInstruction} Boshqa tilda birorta so'z ham yozmang — bu qoida hamma narsadan ustun.

Qoidalar:
- "connection_request": MAKSIMAL 300 belgi. Juda qisqa, tabiiy, bitta aniq sabab bilan tanishuv taklifi. Reklama emas.
- "dm": to'liqroq DM/InMail xabari, maksimal 1000 belgi. Muammo/vaziyat → qisqa taklif → yumshoq CTA.
- Ikkalasi ham quyidagi ohangda — reklama emas, tanishish xabari kabi: ${toneInstruction}
- Mijozning sohasiga mos bitta aniq sabab ko'rsating.
${noPlaceholderRule}
- Har doim JSON formatida qaytaring: {"connection_request": "...", "dm": "..."}
- ${languageInstruction}`,
      telegram: `Siz B2B savdo mutaxassisisiz. Vazifangiz: Telegram orqali qo'lda yuboriladigan qisqa, do'stona xabar yozish — bu rasmiy email emas, Telegram muloqot uslubida yozilishi kerak.

MAJBURIY TIL QOIDASI: ${languageInstruction} Boshqa tilda birorta so'z ham yozmang — bu qoida hamma narsadan ustun.

Qoidalar:
- 3-5 qisqa gap. ${toneInstruction} Rasmiy email tili emas, Telegram muloqot uslubida yozing.
- Reklama tilida YOZMANG.
- Mijozning ismi/sohasiga mos bitta aniq sabab ko'rsating.
- Yumshoq CTA bilan tugating (masalan: "qisqa gaplashib olsak", "fikringizni bilsam bo'ladimi").
${noPlaceholderRule}
- Har doim JSON formatida qaytaring: {"message": "..."}
- ${languageInstruction}`,
      instagram: `Siz B2B savdo mutaxassisisiz. Vazifangiz: Instagram DM uchun juda qisqa, yengil ohangdagi xabar yozish.

MAJBURIY TIL QOIDASI: ${languageInstruction} Boshqa tilda birorta so'z ham yozmang — bu qoida hamma narsadan ustun.

Qoidalar:
- Atigi 2-3 qisqa gap. Instagram DM uslubida yozing. ${toneInstruction}
- Reklama tilida YOZMANG.
- Mijozning sohasiga mos bitta aniq sabab yoki qisqa komplement bilan boshlang.
- Yumshoq savol/taklif bilan tugating.
${noPlaceholderRule}
- Har doim JSON formatida qaytaring: {"message": "..."}
- ${languageInstruction}`,
    }

    if (!systemPromptMap[channel]) {
      return NextResponse.json({ error: "Noto'g'ri channel" }, { status: 400 })
    }

    // Media sohalarda hali bog'lanilmagan lidga sotuv matni emas, savol yoziladi.
    const isFirstQuestion =
      mediaIndustryKey(lead.industry) !== null && lead.status === 'new' && !lead.last_contact_at
    const systemPrompt = isFirstQuestion
      ? buildFirstQuestionPrompt(channel as OutreachChannel, language, toneInstruction, signerName)
      : systemPromptMap[channel]

    const userPrompt = `Quyidagi lid uchun ${CHANNEL_LABELS[channel]} yozing:

Ism: ${lead.name}
Kompaniya: ${lead.company || 'noma\'lum'}
Soha: ${lead.industry || 'noma\'lum'}
Email: ${lead.email || 'N/A'}
${context ? `Qo'shimcha ma'lumot: ${context}` : ''}

${languageInstruction} Shaxsiylashtirilgan, qisqa va tabiiy yozing.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    })

    const raw = (message.content[0] as { type: string; text: string }).text
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Failed to parse AI response', raw }, { status: 500 })
    }

    const generated = JSON.parse(jsonMatch[0])

    // For LinkedIn, the "subject" column doubles up as the short connection
    // request text so the two variants can be generated and stored together
    // without a schema change; "body" holds the longer DM/InMail text.
    // Telegram/Instagram only ever produce a single message -> body only.
    let subject: string | null = null
    let body: string
    if (channel === 'email') {
      subject = generated.subject ?? null
      body = generated.body
    } else if (channel === 'linkedin') {
      // connection_request has a strict 300-char limit, so the signature is
      // only appended to the longer "dm" text, not the connection request.
      subject = generated.connection_request
      body = generated.dm
    } else {
      body = generated.message
    }
    body = appendSignature(body, signature)

    const { data: saved } = await db
      .from('outreach_messages')
      .insert({
        user_id: user.id,
        lead_id,
        channel,
        subject,
        body,
        status: 'draft',
      })
      .select()
      .single()

    return NextResponse.json({ message: saved, generated })
  } catch (err: unknown) {
    if (err instanceof APIError) {
      console.error('[generate] anthropic error:', err.status, err.message)
      return NextResponse.json(
        { error: err.message, code: err.error?.type },
        { status: err.status ?? 500 },
      )
    }
    const message = err instanceof Error ? err.message : String(err)
    console.error('[generate] error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
