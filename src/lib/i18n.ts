import type { Language } from './types';

export const SYLHET_DISTRICTS = [
  'Sylhet (সিলেট)',
  'Moulvibazar (মৌলভীবাজার)',
  'Habiganj (হবিগঞ্জ)',
  'Sunamganj (সুনামগঞ্জ)',
  'Dhaka (ঢাকা)',
  'Chattogram (চট্টগ্রাম)',
  'Cumilla (কুমিল্লা)',
  'Brahmanbaria (ব্রাহ্মণবাড়িয়া)',
  'Gazipur (গাজীপুর)',
  'Narayanganj (নারায়ণগঞ্জ)',
  'Rajshahi (রাজশাহী)',
  'Khulna (খুলনা)',
  'Barishal (বরিশাল)',
  'Rangpur (রংপুর)',
  'Mymensingh (ময়মনসিংহ)',
  'Abroad / UK (প্রবাসী - যুক্তরাজ্য)',
  'Abroad / USA-Canada (প্রবাসী - আমেরিকা/কানাডা)',
  'Abroad / Middle East (প্রবাসী - মধ্যপ্রাচ্য)',
  'Abroad / Europe (প্রবাসী - ইউরোপ)',
];

export const ASSETS = {
  redGoldHero: '/src/assets/images/red_gold_hero_backdrop_1798128000024.jpg',
  redGoldCrest: '/src/assets/images/red_gold_emblem_crest_1798128007289.jpg',
  heroBackdrop: '/src/assets/images/hero_wedding_backdrop_1798027286818.jpg',
  emblemLogo: '/src/assets/images/sylheti_gotok_emblem_1798027285714.jpg',
  brideGroomArt: '/src/assets/images/bride_groom_illustration_1798027286391.jpg',
  weddingRings: '/src/assets/images/wedding_rings_floral_1798027287764.jpg',
  islamicPattern: '/src/assets/images/islamic_pattern_banner_1798027286516.jpg',
};

export function statusLabel(status: string, lang: Language): string {
  const map: Record<string, { bn: string; en: string }> = {
    Pending: { bn: 'অপেক্ষমাণ', en: 'Pending' },
    'Under Review': { bn: 'পর্যালোচনাধীন', en: 'Under Review' },
    Approved: { bn: 'অনুমোদিত', en: 'Approved' },
    'Suitable Match Found': { bn: 'উপযুক্ত পাত্র/পাত্রী পাওয়া গেছে', en: 'Suitable Match Found' },
    'Family Introduction': { bn: 'পারিবারিক পরিচিতি', en: 'Family Introduction' },
    Completed: { bn: 'সম্পন্ন', en: 'Completed' },
    Rejected: { bn: 'প্রত্যাখ্যাত', en: 'Rejected' },
  };
  return map[status]?.[lang] || status;
}

export function roleLabel(role: string, lang: Language): string {
  const map: Record<string, { bn: string; en: string }> = {
    owner: { bn: 'মূল মালিক (সুপার অ্যাডমিন)', en: 'Owner Super Admin' },
    manager: { bn: 'ম্যানেজার অ্যাডমিন', en: 'Manager Admin' },
    employee: { bn: 'কর্মী অ্যাডমিন', en: 'Employee Admin' },
    support: { bn: 'গ্রাহক সেবা প্রতিনিধি', en: 'Customer Support' },
    user: { bn: 'সদস্য', en: 'Member' },
  };
  return map[role]?.[lang] || role;
}
