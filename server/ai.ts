import { GoogleGenAI } from '@google/genai';
import type { BiodataRecord, PlatformSettings, ServicePackageRecord } from './types.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function runSylhetiGotokAssistant(params: {
  message: string;
  history: ChatTurn[];
  language: 'bn' | 'en';
  settings: PlatformSettings;
  activePackages?: ServicePackageRecord[];
  userContext?: {
    fullName: string;
    role: string;
    vipStatus: string;
    biodataStatus?: string;
    gender?: string;
  } | null;
  approvedAnonymousSummaries: string[];
}): Promise<{ reply: string; usedGemini: boolean }> {
  const { message, history, language, settings, activePackages = [], userContext, approvedAnonymousSummaries } = params;

  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }

  const pkgSummary = activePackages
    .filter((p) => p.active)
    .map((p) => `- ${p.nameEn} (${p.nameBn}): BDT ${p.priceBdt} / ${p.durationDays} days`)
    .join('\n');

  const bkashLine = settings.secondaryBkashNumber
    ? `Primary: ${settings.bkashNumber}, Secondary: ${settings.secondaryBkashNumber}`
    : `${settings.bkashNumber}`;

  const systemInstruction = `
You are the official **SYLHETI GHOTOK** (সিলেটি ঘটক) AI Assistant — a polite, trustworthy, family-oriented matrimonial guide managed by the platform Owner.

LANGUAGE & SYLHETI FLUENCY:
1. Understand Standard Bangla (বাংলা), **Sylheti dialect expressions (সিলেটি ভাষা)** — such as ফুয়া (boy/son), ফুরি (girl/daughter), বিয়া (marriage), খবোর কিতা (how are you), বাড়ি কই (where is your home), ভালা পাত্র/পাত্রী (good bride/groom), কয় টাকা (how much), বিকাশ নম্বর — and English naturally.
2. Reply warmly in ${language === 'bn' ? 'clear, readable Bangla (বাংলা), or English if the user writes in English' : 'clear English, or Bangla if the user writes in Bangla'}. You may respectfully acknowledge Sylheti phrases when users use them.

STRICT PRIVACY & HONESTY RULES:
1. NEVER invent user profiles, fake marriage proposals, payment confirmations, or personal contact details.
2. NEVER reveal any member's name, phone number, email, address, photo, or CV.
3. NEVER claim a payment succeeded without admin verification.
4. NEVER guarantee marriage or make final matchmaking decisions. All introductions require mutual consent and Owner approval.

LIVE PLATFORM INFORMATION:
- Official Contact & WhatsApp: ${settings.contactPhone} (WhatsApp: ${settings.whatsappPhone})
- Official bKash Numbers (Send Money): ${bkashLine}
- Default VIP Fee: BDT ${settings.vipFee} (${settings.vipDurationDays} days)
- Active Paid Packages:
${pkgSummary || `- VIP Membership: BDT ${settings.vipFee} (${settings.vipDurationDays} days)`}
- Service Hours (Bangladesh Time):
  - Regular Service: ${settings.regularStartHour}:00 – ${settings.regularEndHour}:00
  - VIP Service: ${settings.vipStartHour}:00 – ${settings.vipEndHour === 24 ? '12:00 AM' : settings.vipEndHour + ':00'}
- Registration: Adults 18+ only (Bride / Groom / Guardian).
- Uploads: Profile photo, additional photos, complete biodata PDF, CV, certificates (max 5MB per file, camera/gallery supported, stored privately).
- Matching Flow: Biodata submitted privately → Pending → Under Review → Approved → Suitable Match Found → Family Introduction → Completed.
${settings.aiCustomInstruction ? `\nOWNER GUIDANCE: ${settings.aiCustomInstruction}` : ''}
${
  userContext
    ? `\nCURRENT USER: Role=${userContext.role}, VIP=${userContext.vipStatus}, BiodataStatus=${userContext.biodataStatus ?? 'Not Submitted'}`
    : '\nCURRENT USER: Guest visitor'
}
${
  settings.aiAllowSuggestions && approvedAnonymousSummaries.length > 0
    ? `\nANONYMIZED APPROVED PROFILES (NO PII — discuss preferences generally; Owner handles contact requests):\n${approvedAnonymousSummaries.slice(0, 10).join('\n')}`
    : ''
}
`.trim();

  const transcript = history
    .slice(-8)
    .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
    .join('\n');

  const prompt = transcript ? `${transcript}\nUser: ${message}\nAssistant:` : message;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return { reply: text, usedGemini: true };
}

export async function draftBiodataSummaryWithAi(params: {
  language: 'bn' | 'en';
  details: {
    registrationType: string;
    age?: number;
    educationLevel?: string;
    profession?: string;
    district?: string;
    familyBackground?: string;
    expectations?: string;
  };
}): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  const { language, details } = params;
  const prompt = `Draft a respectful, family-oriented matrimonial bio and partner expectation paragraph in ${
    language === 'bn' ? 'clear, natural Bangla (বাংলা)' : 'English'
  } for a ${details.registrationType} profile:
- Age: ${details.age || 'Not specified'}
- Education: ${details.educationLevel || 'Not specified'}
- Profession: ${details.profession || 'Not specified'}
- District: ${details.district || 'Sylhet'}
- Family Background: ${details.familyBackground || 'Respectable family'}
- Expectations: ${details.expectations || 'Educated, kind, and family-oriented partner'}

Keep it concise (4-6 sentences), warm, humble, culturally respectful for a Sylheti/Bangladeshi family. Do NOT invent names or phone numbers.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You help families write polite, modest, well-structured matrimonial biodata introductions for SYLHETI GHOTOK.',
    generation_config: { thinking_level: 'minimal' },
    store: false,
  });

  return interaction.output_text?.trim() || '';
}

export async function draftFamilyIntroductionWithAi(params: {
  language: 'bn' | 'en';
  context: string;
}): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Write a respectful, polite first family introduction message in ${
      params.language === 'bn' ? 'Bangla (বাংলা)' : 'English'
    } for a matrimonial proposal inquiry. Context: ${params.context}. Do NOT invent personal phone numbers or fake profile details.`,
    system_instruction: 'You write dignified, culturally respectful Bangladeshi/Sylheti marriage introduction messages.',
    generation_config: { thinking_level: 'minimal' },
    store: false,
  });
  return interaction.output_text?.trim() || '';
}

export function buildAnonymizedSummary(b: BiodataRecord): string {
  return `- [${b.profileCode}] ${b.gender === 'Female' ? 'Bride' : 'Groom'}, Age ${b.age}, ${b.maritalStatus}, ${b.educationLevel}, ${b.profession || b.occupation}, District: ${b.district}, Religion: ${b.religion}`;
}
