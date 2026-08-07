const fs = require("fs");
const path = require("path");
const fetch = require("node-fetch");

function stripTags(str) {
  if (!str) return "";
  return str.replace(/<i[^>]*>.*?<\/i>/gi, "").replace(/<[^>]+>/g, "").trim();
}

function parseHebrewComment(rawHebrew) {
  if (!rawHebrew) return { dh: "", body: "" };
  const boldMatch = rawHebrew.match(/<(?:b|strong)[^>]*>(.*?)<\/(?:b|strong)>/i);
  if (boldMatch) {
    const dh = stripTags(boldMatch[1]).replace(/[.:\-]$/, "").trim();
    const rawBody = rawHebrew.replace(/<(?:b|strong)[^>]*>.*?<\/(?:b|strong)>[:\s.-]*/i, "");
    const body = stripTags(rawBody);
    return { dh, body };
  }
  return { dh: "", body: stripTags(rawHebrew) };
}

function parseEnglishComment(rawEnglish, hebrewDH) {
  if (!rawEnglish || rawEnglish.trim() === "") return { dh: "", body: "" };
  const boldMatch = rawEnglish.match(/<(?:b|strong)[^>]*>(.*?)<\/(?:b|strong)>/i);
  if (boldMatch) {
    const dh = stripTags(boldMatch[1]).replace(/[.:\-]$/, "").trim();
    const rawBody = rawEnglish.replace(/<(?:b|strong)[^>]*>.*?<\/(?:b|strong)>[:\s.-]*/i, "");
    const body = stripTags(rawBody);
    if (dh.length > 0) return { dh, body };
  }
  const cleanEn = stripTags(rawEnglish);
  const parts = cleanEn.split(/\s*[–—:-]\s*/);
  if (parts.length > 1 && parts[0].trim().length > 0) {
    return { dh: parts[0].trim(), body: parts.slice(1).join(" ").trim() };
  }
  if (hebrewDH) return { dh: hebrewDH, body: cleanEn };
  return { dh: "", body: cleanEn };
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function downloadAvot() {
  console.log("=== Starting Avot Download ===");
  const vhe = encodeURIComponent("Torat-Emet");
  const outputDir = path.join(__dirname, "output");
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

  let chapter = 1;
  let hasMoreChapters = true;
  const tractateData = [];

  while (hasMoreChapters) {
    let mishna = 1;
    let hasMoreMishnayot = true;

    while (hasMoreMishnayot) {
      let ref = "Bartenura_on_Pirkei_Avot." + chapter + "." + mishna;
      let url = "https://www.sefaria.org/api/texts/" + ref + "?vhe=" + vhe + "&context=0";

      try {
        let response = await fetch(url);
        let data = await response.json();

        if (!response.ok || !data.he || (Array.isArray(data.he) && data.he.length === 0)) {
          ref = "Bartenura_on_Mishnah_Avot." + chapter + "." + mishna;
          url = "https://www.sefaria.org/api/texts/" + ref + "?vhe=" + vhe + "&context=0";
          response = await fetch(url);
          data = await response.json();
        }

        if (!response.ok || data.error || !data.he || (Array.isArray(data.he) && data.he.length === 0)) {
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

          const isMatched = parsedHe.dh !== "" && parsedEn.dh !== "";
          const isHebrewOnly = parsedHe.dh !== "" && parsedEn.dh === "";

          tractateData.push({
            tractate: "Avot",
            chapter,
            mishna,
            commentIndex: i + 1,
            status: isMatched ? "matched" : (isHebrewOnly ? "hebrew_only" : "fallback_raw"),
            hebrewDH: parsedHe.dh,
            hebrewBody: parsedHe.body,
            englishDH: parsedEn.dh,
            englishBody: isMatched ? parsedEn.body : stripTags(rawEn)
          });
        }

        mishna++;
        await sleep(150);
      } catch (err) {
        hasMoreMishnayot = false;
        if (mishna === 1) hasMoreChapters = false;
      }
    }

    if (hasMoreChapters) {
      console.log("Processed Avot Chapter " + chapter + " (" + (mishna - 1) + " Mishnayot)");
      chapter++;
    }
  }

  const filePath = path.join(outputDir, "Avot.json");
  fs.writeFileSync(filePath, JSON.stringify(tractateData, null, 2));
  console.log("\n🎉 Saved " + tractateData.length + " total comments to " + filePath);
}

downloadAvot();