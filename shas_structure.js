const SHAS_STRUCTURE = [
  {
    id: "zeraim",
    nameEn: "Zeraim",
    nameHeb: "זרעים",
    translation: "Seeds",
    tractates: [
      { id: "Berakhot", nameEn: "Berakhot", nameHeb: "ברכות", chapters: 9 },
      { id: "Peah", nameEn: "Peah", nameHeb: "פאה", chapters: 8 },
      { id: "Demai", nameEn: "Demai", nameHeb: "דמאי", chapters: 7 },
      { id: "Kilayim", nameEn: "Kilayim", nameHeb: "כלאים", chapters: 9 },
      { id: "Sheviit", nameEn: "Shevi'it", nameHeb: "שביעית", chapters: 10 },
      { id: "Terumot", nameEn: "Terumot", nameHeb: "תרומות", chapters: 11 },
      { id: "Maaserot", nameEn: "Ma'aserot", nameHeb: "מעשרות", chapters: 5 },
      { id: "Maaser_Sheni", nameEn: "Ma'aser Sheni", nameHeb: "מעשר שני", chapters: 5 },
      { id: "Challah", nameEn: "Challah", nameHeb: "חלה", chapters: 4 },
      { id: "Orlah", nameEn: "Orlah", nameHeb: "ערלה", chapters: 3 },
      { id: "Bikkurim", nameEn: "Bikkurim", nameHeb: "ביכורים", chapters: 4 }
    ]
  },
  {
    id: "moed",
    nameEn: "Moed",
    nameHeb: "מועד",
    translation: "Festivals",
    tractates: [
      { id: "Shabbat", nameEn: "Shabbat", nameHeb: "שבת", chapters: 24 },
      { id: "Eruvin", nameEn: "Eruvin", nameHeb: "עירובין", chapters: 10 },
      { id: "Pesachim", nameEn: "Pesachim", nameHeb: "פסחים", chapters: 10 },
      { id: "Shekalim", nameEn: "Shekalim", nameHeb: "שקלים", chapters: 8 },
      { id: "Yoma", nameEn: "Yoma", nameHeb: "יומא", chapters: 8 },
      { id: "Sukkah", nameEn: "Sukkah", nameHeb: "סוכה", chapters: 5 },
      { id: "Beitzah", nameEn: "Beitzah", nameHeb: "ביצה", chapters: 5 },
      { id: "Rosh_Hashanah", nameEn: "Rosh Hashanah", nameHeb: "ראש השנה", chapters: 4 },
      { id: "Taanit", nameEn: "Taanit", nameHeb: "תענית", chapters: 4 },
      { id: "Megillah", nameEn: "Megillah", nameHeb: "מגילה", chapters: 4 },
      { id: "Moed_Katan", nameEn: "Moed Katan", nameHeb: "מועד קטן", chapters: 3 },
      { id: "Chagigah", nameEn: "Chagigah", nameHeb: "חגיגה", chapters: 3 }
    ]
  },
  {
    id: "nashim",
    nameEn: "Nashim",
    nameHeb: "נשים",
    translation: "Women",
    tractates: [
      { id: "Yevamot", nameEn: "Yevamot", nameHeb: "יבמות", chapters: 16 },
      { id: "Ketubot", nameEn: "Ketubot", nameHeb: "כתובות", chapters: 13 },
      { id: "Nedarim", nameEn: "Nedarim", nameHeb: "נדרים", chapters: 11 },
      { id: "Nazir", nameEn: "Nazir", nameHeb: "נזיר", chapters: 9 },
      { id: "Sotah", nameEn: "Sotah", nameHeb: "סוטה", chapters: 9 },
      { id: "Gittin", nameEn: "Gittin", nameHeb: "גיטין", chapters: 9 },
      { id: "Kiddushin", nameEn: "Kiddushin", nameHeb: "קידושין", chapters: 4 }
    ]
  },
  {
    id: "nezikin",
    nameEn: "Nezikin",
    nameHeb: "נזיקין",
    translation: "Damages",
    tractates: [
      { id: "Bava_Kamma", nameEn: "Bava Kamma", nameHeb: "בבא קמא", chapters: 10 },
      { id: "Bava_Metzia", nameEn: "Bava Metzia", nameHeb: "בבא מציעא", chapters: 10 },
      { id: "Bava_Batra", nameEn: "Bava Batra", nameHeb: "בבא בתרא", chapters: 10 },
      { id: "Sanhedrin", nameEn: "Sanhedrin", nameHeb: "סנהדרין", chapters: 11 },
      { id: "Makkot", nameEn: "Makkot", nameHeb: "מכות", chapters: 3 },
      { id: "Shevuot", nameEn: "Shevuot", nameHeb: "שבועות", chapters: 8 },
      { id: "Eduyot", nameEn: "Eduyot", nameHeb: "עדויות", chapters: 8 },
      { id: "Avodah_Zarah", nameEn: "Avodah Zarah", nameHeb: "עבודה זרה", chapters: 5 },
      { id: "Avot", nameEn: "Pirkei Avot", nameHeb: "אבות", chapters: 6 },
      { id: "Horayot", nameEn: "Horayot", nameHeb: "הוריות", chapters: 3 }
    ]
  },
  {
    id: "kodashim",
    nameEn: "Kodashim",
    nameHeb: "קדשים",
    translation: "Holy Things",
    tractates: [
      { id: "Zevachim", nameEn: "Zevachim", nameHeb: "זבחים", chapters: 14 },
      { id: "Menachot", nameEn: "Menachot", nameHeb: "מנחות", chapters: 13 },
      { id: "Chullin", nameEn: "Chullin", nameHeb: "חולין", chapters: 12 },
      { id: "Bekhorot", nameEn: "Bekhorot", nameHeb: "בכורות", chapters: 9 },
      { id: "Arakhin", nameEn: "Arakhin", nameHeb: "ערכין", chapters: 9 },
      { id: "Temurah", nameEn: "Temurah", nameHeb: "תמורה", chapters: 7 },
      { id: "Keritot", nameEn: "Keritot", nameHeb: "כריתות", chapters: 6 },
      { id: "Meilah", nameEn: "Meilah", nameHeb: "מעילה", chapters: 6 },
      { id: "Tamid", nameEn: "Tamid", nameHeb: "תמיד", chapters: 6 },
      { id: "Middot", nameEn: "Middot", nameHeb: "מידות", chapters: 5 },
      { id: "Kinnim", nameEn: "Kinnim", nameHeb: "קנים", chapters: 3 }
    ]
  },
  {
    id: "tohorot",
    nameEn: "Tohorot",
    nameHeb: "טהרות",
    translation: "Purities",
    tractates: [
      { id: "Kelim", nameEn: "Kelim", nameHeb: "כלים", chapters: 30 },
      { id: "Oholot", nameEn: "Oholot", nameHeb: "אהלות", chapters: 18 },
      { id: "Negaim", nameEn: "Negaim", nameHeb: "נגעים", chapters: 14 },
      { id: "Parah", nameEn: "Parah", nameHeb: "פרה", chapters: 12 },
      { id: "Tahorot", nameEn: "Tahorot", nameHeb: "טהרות", chapters: 10 },
      { id: "Mikvaot", nameEn: "Mikvaot", nameHeb: "מקואות", chapters: 10 },
      { id: "Niddah", nameEn: "Niddah", nameHeb: "נדה", chapters: 10 },
      { id: "Makhshirin", nameEn: "Makhshirin", nameHeb: "מכשירים", chapters: 6 },
      { id: "Zavim", nameEn: "Zavim", nameHeb: "זבים", chapters: 5 },
      { id: "Tevul_Yom", nameEn: "Tevul Yom", nameHeb: "טבול יום", chapters: 4 },
      { id: "Yadayim", nameEn: "Yadayim", nameHeb: "ידיים", chapters: 4 },
      { id: "Okatzin", nameEn: "Okatzin", nameHeb: "עוקצין", chapters: 3 }
    ]
  }
];

module.exports = SHAS_STRUCTURE;
