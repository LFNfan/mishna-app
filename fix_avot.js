const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');

function stripTags(str) {
  if (!str) return "";
  return str.replace(/<i[^>]*>.*?<\/i>/gi, "").replace(/<[^>]+>/g, "").trim();
}

function parseHebrewComment(rawHebrew) {
  if (!rawHebrew) return { dh: "", body: "" };
  const boldMatch = rawHebrew.match(/<(?:b|strong)[^>]*>(.*?)<\/(?:b|strong)>/i);
  if (boldMatch) {
    const dh = stripTags(boldMatch[1]).replace(/[.:-]$/, "").trim();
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
    const dh = stripTags(boldMatch[1]).replace(/[.:-]$/, "").trim();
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
  const outputDir = path.join(__dirname, "output");
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

  const tractateData = [];

  // Pirkei Avot has 6 chapters
  for (let chapter = 1; chapter <= 6; chapter++) {
    let mishna = 1;
    let chapterComments = 0;

    while (true) {
      const ref = `Bartenura_on_Pirkei_Avot.${chapter}.${mishna}`;
      const url = `https://www.sefaria.org/api/texts/${ref}?context=0`;

      try {
        const response = await fetch(url);
        const data = await response.json();

        // Standardize Hebrew to array regardless of whether Sefaria returned string or array
        let heList = [];
        if (Array.isArray(data.he)) {
          heList = data.he.flat(Infinity);
        } else if (typeof data.he === 'string' && data.he.trim() !== '') {
          heList = [data.he];
        }

        // If no Hebrew content for this Mishna, break loop for this chapter
        if (!response.ok || heList.length === 0) {
          break;
        }

        let enList = [];
        if (Array.isArray(data.text)) {
          enList = data.text.flat(Infinity);
        } else if (typeof data.text === 'string' && data.text.trim() !== '') {
          enList = [data.text];
        }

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
          chapterComments++;
        }

        mishna++;
        await sleep(100);
      } catch (err) {
        console.error(`Error fetching ${ref}:`, err.message);
        break;
      }
    }

    console.log(`Processed Avot Chapter ${chapter}: ${mishna - 1} Mishnayot (${chapterComments} comments)`);
  }

  const filePath = path.join(outputDir, "Avot.json");
  fs.writeFileSync(filePath, JSON.stringify(tractateData, null, 2));
  console.log(`\n🎉 Saved ${tractateData.length} total comments to ${filePath}`);
}

downloadAvot();
