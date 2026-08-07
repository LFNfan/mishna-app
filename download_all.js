const fs = require("fs");
const path = require("path");
const fetch = require("node-fetch");

const TRACTATES = [
  "Berakhot", "Peah", "Demai", "Kilayim", "Sheviit", "Terumot", "Maaserot", "Maaser_Sheni", "Challah", "Orlah", "Bikkurim",
  "Shabbat", "Eruvin", "Pesachim", "Shekalim", "Yoma", "Sukkah", "Beitzah", "Rosh_Hashanah", "Taanit", "Megillah", "Moed_Katan", "Chagigah",
  "Yevamot", "Ketubot", "Nedarim", "Nazir", "Sotah", "Gittin", "Kiddushin",
  "Bava_Kamma", "Bava_Metzia", "Bava_Batra", "Sanhedrin", "Makkot", "Shevuot", "Eduyot", "Avodah_Zarah", "Avot", "Horayot",
  "Zevachim", "Menachot", "Chullin", "Bekhorot", "Arakhin", "Temurah", "Keritot", "Meilah", "Tamid", "Middot", "Kinnim",
  "Kelim", "Oholot", "Negaim", "Parah", "Tahorot", "Mikvaot", "Niddah", "Makhshirin", "Zavim", "Tevul_Yom", "Yadayim", "Okatzin"
];

// Special ref overrides for tractates that omit "Mishnah_" or use alternate titles on Sefaria
const REF_PREFIXES = {
  "Maaserot": "Bartenura_on_Mishnah_Maasrot",
  "Avot": "Bartenura_on_Mishnah_Avot",
  "Okatzin": "Bartenura_on_Mishnah_Oktzin"
};

function getSefariaRef(tractate, chapter, mishna) {
  const prefix = REF_PREFIXES[tractate] || ("Bartenura_on_Mishnah_" + tractate);
  return prefix + "." + chapter + "." + mishna;
}

function stripTags(str) {
  if (!str) return "";
  return str
    .replace(/<i[^>]*>.*?<\/i>/gi, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function parseHebrewComment(rawHebrew) {
  if (!rawHebrew) return { dh: "", body: "" };

  const boldMatch = rawHebrew.match(/<(?:b|strong)[^>]*>(.*?)<\/(?:b|strong)>/i);
  
  if (boldMatch) {
    const dh = stripTags(boldMatch[1]).replace(/[.:\-:]$/, "").trim();
    const rawBody = rawHebrew.replace(/<(?:b|strong)[^>]*>.*?<\/(?:b|strong)>[:\s\.-]*/i, "");
    const body = stripTags(rawBody);
    return { dh, body };
  }

  return { dh: "", body: stripTags(rawHebrew) };
}

function parseEnglishComment(rawEnglish, hebrewDH) {
  if (!rawEnglish || rawEnglish.trim() === "") return { dh: "", body: "" };

  const boldMatch = rawEnglish.match(/<(?:b|strong)[^>]*>(.*?)<\/(?:b|strong)>/i);
  if (boldMatch) {
    const dh = stripTags(boldMatch[1]).replace(/[.:\-:]$/, "").trim();
    const rawBody = rawEnglish.replace(/<(?:b|strong)[^>]*>.*?<\/(?:b|strong)>[:\s\.-]*/i, "");
    const body = stripTags(rawBody);
    if (dh.length > 0) return { dh, body };
  }

  const cleanEn = stripTags(rawEnglish);

  const quoteMatch = cleanEn.match(/^["“]([^"”]+)["”][:\s\-]*(.*)/);
  if (quoteMatch) {
    return {
      dh: quoteMatch[1].trim(),
      body: quoteMatch[2].trim()
    };
  }

  const parts = cleanEn.split(/\s*[–—:-]\s*/);
  if (parts.length > 1 && parts[0].trim().length > 0) {
    return {
      dh: parts[0].trim(),
      body: parts.slice(1).join(" ").trim()
    };
  }

  if (hebrewDH) {
    return {
      dh: hebrewDH,
      body: cleanEn
    };
  }

  return { dh: "", body: cleanEn };
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function downloadTractate(tractate) {
  const outputDir = path.join(__dirname, "output");
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

  const filePath = path.join(outputDir, tractate + ".json");

  // Re-download if file is missing or has 0 entries
  if (fs.existsSync(filePath)) {
    const existing = JSON.parse(fs.readFileSync(filePath));
    if (existing.length > 0) {
      console.log("⏩ Skipping " + tractate + " (already downloaded: " + existing.length + " comments)");
      return;
    }
  }

  console.log("\n=== Starting " + tractate + " ===");
  const vhe = encodeURIComponent("Torat-Emet");

  let chapter = 1;
  let hasMoreChapters = true;
  const tractateData = [];
  let matchedCount = 0;
  let hebrewOnlyCount = 0;
  let fallbackCount = 0;

  while (hasMoreChapters) {
    let mishna = 1;
    let hasMoreMishnayot = true;

    while (hasMoreMishnayot) {
      const ref = getSefariaRef(tractate, chapter, mishna);
      const url = "https://www.sefaria.org/api/texts/" + ref + "?vhe=" + vhe + "&context=0";

      try {
        const response = await fetch(url);
        if (!response.ok) {
          if (mishna === 1) hasMoreChapters = false;
          hasMoreMishnayot = false;
          break;
        }

        const data = await response.json();
        if (data.error || !data.he || (Array.isArray(data.he) && data.he.length === 0)) {
          if (mishna === 1) hasMoreChapters = false;
          hasMoreMishnayot = false;
          break;
        }

        const heList = Array.isArray(data.he) ? data.he : [data.he];
        const enList = Array.isArray(data.text) ? data.text : [data.text];

        const totalComments = Math.max(heList.length, enList.length);

        for (let i = 0; i < totalComments; i++) {
          const rawHe = heList[i] || "";
          const rawEn = enList[i] || "";

          const parsedHe = parseHebrewComment(rawHe);
          const parsedEn = parseEnglishComment(rawEn, parsedHe.dh);

          if (parsedHe.dh !== "" && parsedEn.dh !== "") {
            matchedCount++;
            tractateData.push({
              tractate,
              chapter,
              mishna,
              commentIndex: i + 1,
              status: "matched",
              hebrewDH: parsedHe.dh,
              hebrewBody: parsedHe.body,
              englishDH: parsedEn.dh,
              englishBody: parsedEn.body
            });
          } else if (parsedHe.dh !== "" && parsedEn.dh === "") {
            hebrewOnlyCount++;
            tractateData.push({
              tractate,
              chapter,
              mishna,
              commentIndex: i + 1,
              status: "hebrew_only",
              hebrewDH: parsedHe.dh,
              hebrewBody: parsedHe.body,
              englishDH: "",
              englishBody: stripTags(rawEn)
            });
          } else {
            fallbackCount++;
            tractateData.push({
              tractate,
              chapter,
              mishna,
              commentIndex: i + 1,
              status: "fallback_raw",
              hebrewDH: parsedHe.dh,
              hebrewBody: stripTags(rawHe),
              englishDH: parsedEn.dh,
              englishBody: stripTags(rawEn)
            });
          }
        }

        mishna++;
        await sleep(150);
      } catch (err) {
        hasMoreMishnayot = false;
        if (mishna === 1) hasMoreChapters = false;
      }
    }

    if (hasMoreChapters) {
      console.log("Processed " + tractate + " Chapter " + chapter + " (" + (mishna - 1) + " Mishnayot)");
      chapter++;
    }
  }

  fs.writeFileSync(filePath, JSON.stringify(tractateData, null, 2));
  console.log("Saved " + tractateData.length + " total comments to " + filePath + " (" + matchedCount + " dual-lang matched, " + hebrewOnlyCount + " hebrew-only, " + fallbackCount + " fallbacks)");
}

async function startBatchDownload() {
  for (const tractate of TRACTATES) {
    await downloadTractate(tractate);
  }
  console.log("\nALL TRACTATES DOWNLOADED SUCCESSFULLY!");
}

startBatchDownload();
