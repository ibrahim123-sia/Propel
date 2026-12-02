/**
 * Common Dubai area names as visitors write them in other languages and scripts, mapped to the
 * English names the agency stores ("دبي مارينا", "ڈاؤن ٹاؤن", "Дубай Марина" -> Dubai Marina,
 * Downtown Dubai). The assistant is told to pass English names to its tools, but a model
 * sometimes copies the visitor's words; findLocations (lookup.ts) maps them first, so the
 * search still finds the listings. Areas not listed here keep their name as given.
 */

const aliases: Record<string, string[]> = {
  Dubai: ["دبي", "دبئی", "Дубай", "दुबई", "迪拜"],
  "Dubai Marina": [
    "marina",
    "دبي مارينا",
    "مارينا دبي",
    "مارينا",
    "مرسى دبي",
    "دبئی مرینا",
    "مرینا",
    "Дубай Марина",
    "Марина",
    "दुबई मरीना",
    "मरीना",
    "迪拜码头",
    "迪拜滨海",
  ],
  "Downtown Dubai": [
    "downtown",
    "داون تاون",
    "داون تاون دبي",
    "وسط مدينة دبي",
    "ڈاؤن ٹاؤن",
    "ڈاؤن ٹاؤن دبئی",
    "Даунтаун",
    "Даунтаун Дубай",
    "डाउनटाउन",
    "डाउनटाउन दुबई",
    "迪拜市中心",
    "迪拜市区",
  ],
  "Jumeirah Beach Residence": [
    "jbr",
    "jumeirah beach residences",
    "جي بي آر",
    "جميرا بيتش ريزيدنس",
    "مساكن شاطئ جميرا",
    "جے بی آر",
    "Джумейра Бич Резиденс",
    "जेबीआर",
    "朱美拉海滩住宅",
  ],
  "Business Bay": [
    "الخليج التجاري",
    "بزنس باي",
    "بزنس بے",
    "بزنس بے دبئی",
    "Бизнес Бей",
    "Бизнес Бэй",
    "बिज़नेस बे",
    "बिजनेस बे",
    "商业湾",
  ],
  "Palm Jumeirah": [
    "palm",
    "the palm",
    "نخلة جميرا",
    "النخلة",
    "پام جمیرا",
    "Пальма Джумейра",
    "Палм Джумейра",
    "पाम जुमेराह",
    "朱美拉棕榈岛",
    "棕榈岛",
  ],
  "Jumeirah Village Circle": [
    "jvc",
    "قرية جميرا الدائرية",
    "جميرا فيليج سيركل",
    "جے وی سی",
    "Джумейра Виллидж Серкл",
    "जेवीसी",
    "朱美拉村环",
  ],
  "Dubai Hills Estate": [
    "dubai hills",
    "دبي هيلز",
    "دبي هيلز استيت",
    "دبئی ہلز",
    "Дубай Хиллс",
    "दुबई हिल्स",
    "迪拜山庄",
  ],
  "Dubai Creek Harbour": [
    "creek harbour",
    "creek harbor",
    "dubai creek harbor",
    "ميناء خور دبي",
    "دبي كريك هاربر",
    "دبئی کریک ہاربر",
    "Дубай Крик Харбор",
    "दुबई क्रीक हार्बर",
    "迪拜溪港",
  ],
  "Jumeirah Lake Towers": ["jlt", "أبراج بحيرات جميرا", "جے ایل ٹی", "Джумейра Лейк Тауэрс"],
  "Arabian Ranches": ["المرابع العربية", "عربین رینچز", "Арабиан Ранчес"],
  "Al Barsha": ["البرشاء", "البرشا", "البرشہ", "Аль Барша"],
  Jumeirah: ["جميرا", "جمیرا", "Джумейра", "जुमेराह", "朱美拉"],
  Deira: ["ديرة", "دیرہ", "Дейра", "देरा", "德拉"],
  "Bur Dubai": ["بر دبي", "بر دبئی", "Бур Дубай", "बर दुबई"],
};

/**
 * One spelling for matching: lower case, no Arabic vowel marks or tatweel, the Urdu forms of
 * yeh, kaf and heh written as the Arabic ones, one space.
 */
export function normalizeAreaName(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[یىے]/g, "ي")
    .replace(/ک/g, "ك")
    .replace(/[ہۃة]/g, "ه")
    .replace(/[.,،؛'"’-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const byAlias = new Map<string, string>();
for (const [english, names] of Object.entries(aliases))
  for (const n of [english, ...names]) byAlias.set(normalizeAreaName(n), english);

/** The stored English name for an area written another way, or null when it is not known. */
export function englishAreaName(name: string): string | null {
  return byAlias.get(normalizeAreaName(name)) ?? null;
}

/**
 * Every English way to search for it: the full name, then the short ones agencies also use
 * ("Downtown Dubai", "downtown"). Empty when the name is not a known alias.
 */
export function englishAreaNames(name: string): string[] {
  const english = englishAreaName(name);
  if (!english) return [];
  const latin = aliases[english]!.filter((n) => /^[a-z ]+$/i.test(n));
  return [english, ...latin];
}
