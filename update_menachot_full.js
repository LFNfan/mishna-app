const https = require('https');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Official Mishna counts per chapter for Menachot (13 chapters, 93 total Mishnayot)
const menachotChapterMishnayot = [
  4, 5, 7, 5, 9, 7, 6, 7, 9, 9, 9, 5, 11
];

// Custom English translations for Menachot 13:2 (8 comments)
const menachot13_2_English = [
  {
    dh: "מנחה מין המנחה",
    body: "he who says, “I pledge myself to bring a meal-offering,” or a kind of meal-offering."
  },
  {
    dh: "יביא אחת",
    body: "from the meal-offerings that are mentioned in the portion (i.e., choice flour, in a deep and covered pan, in a pan -without a lid, baked loaves and/or baked wafers)."
  },
  {
    dh: "מנחות",
    body: "are upon me [as a pledge to bring] or that he states: “from a kind/species of the meal offerings are upon me,” he would bring two meal-offerings from one kind."
  },
  {
    dh: "פירשתי",
    body: "kids of meal-offerings that I would bring, but I don’t know how many kinds they are that I vowed to bring."
  },
  {
    dh: "מביא חמשתן",
    body: "a meal-offering of choice flour, a meal-offering in a deep and covered pan, a meal- offering in a pan-without a lid, a meal-offering of that which is baked in an oven and it comes from two kinds – loaves and wafers."
  },
  {
    dh: "רבי אומר",
    body: "Rebbi says: Since it says 'mincha [shel esronim],' it means he specified one [amount]. Perhaps he specified to bring a mincha of one issaron; if he brings 60 issaron in place of [lit. 'in the vessel of] one issaron, it could be an extraneous mincha. Rebbi is of the opinion that since he specified exaclt how big the mincha will be, [he must bring that exact one], therefore he must bring 60 menachot from 1 through 60, one of 1 issaron, one of two issarons, one of three, one of four, until 60. He will find himself bringing in total 1830 issaron of flour, and for certain one of them will fulfill his vow, and it is not a Nedava. The halacha is not according to Rebbi. [If you specified, and forget what you specified, you bring only a 60 issaron mincha.]"
  },
  {
    dh: "יביא ששים עשרון",
    body: "for more than this he is not able to supply. But if he vowed less than this, if does not matter to us, for he makes a condition and states how many he specified will be for my vow and the rest will be a free-will offering (see also, Mishnah 8 in this chapter)."
  },
  {
    dh: "רבי אומר",
    body: "since he said “a meal-offering,” that implies one, so we see, he established it in one utensil, but if he would bring sixty in one utensil, perhaps he vowed less than this, it would be an additional meal-offering, for Rabbi holds that the appointment of a portion is substantial, therefore, he should bring sixty meal-offerings from one until sixty, one of one Isaron, and one of two [Esronim] and one of three [Esronim] and one of four [Esronim] until sixty. That it is found that he brings among them all one thousand eight hundred and thirty Esronim, for certainly vowed one of them, but it is not a free-will offering. But the Halakha is not according to Rabbi [Judah the Prince]."
  }
];

function fetchSefariaText(ref, versionParam = '') {
  return new Promise((resolve, reject) => {
    let url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref)}`;
    if (versionParam) {
      url += `?version=${encodeURIComponent(versionParam)}`;
    }
    https.get(url, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function parseEnglishComment(rawText) {
  if (!rawText) return { dh: '', body: '' };

  let cleaned = rawText.trim();
  let extractedDh = '';

  const bTagMatch = cleaned.match(/^<b>(.*?)<\/b>:?\s*(.*)/s);
  if (bTagMatch) {
    extractedDh = bTagMatch[1].replace(/<[^>]*>/g, '').replace(/[:\.]/g, '').trim();
    cleaned = bTagMatch[2].trim();
  } else {
    const dashMatch = cleaned.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
    if (dashMatch) {
      extractedDh = dashMatch[1].replace(/<[^>]*>/g, '').replace(/[:\.]/g, '').trim();
      cleaned = dashMatch[2].trim();
    }
  }

  cleaned = cleaned.replace(/<[^>]*>/g, '').trim();
  return { dh: extractedDh, body: cleaned };
}

async function processMenachot() {
  console.log('====================================================');
  console.log('     FETCHING & ALIGNING MENACHOT (13 CHAPTERS)     ');
  console.log('====================================================\n');

  const cleanRecords = [];

  for (let ch = 1; ch <= menachotChapterMishnayot.length; ch++) {
    const maxM = menachotChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Menachot.${ch}.${m}`;
      try {
        const heData = await fetchSefariaText(ref, 'hebrew');
        let enData = await fetchSefariaText(ref, 'english');

        let heVersion = (heData.versions && heData.versions.find(v => v.text && v.text.length > 0)) || {};
        let enVersion = (enData.versions && enData.versions.find(v => v.text && v.text.length > 0)) || {};

        let heArray = Array.isArray(heVersion.text) ? heVersion.text : (heVersion.text ? [heVersion.text] : []);
        let enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);

        if (heArray.length > 0 && enArray.length === 0) {
          const fallbackData = await fetchSefariaText(ref, 'Bartenura on Mishnah, trans. by Rabbi Robert Alpert, 2020');
          enVersion = (fallbackData.versions && fallbackData.versions.find(v => v.text && v.text.length > 0)) || {};
          enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);
        }

        if (heArray.length > 0) {
          heArray.forEach((commHtml, idx) => {
            let heDh = '';
            const dhMatch = commHtml.match(/^<b>(.*?)<\/b>/);
            if (dhMatch) {
              heDh = dhMatch[1].replace(/[:\.]/g, '').trim();
            }

            let enDh = '';
            let enBody = '';

            // Use custom provided English for Menachot 13:2
            if (ch === 13 && m === 2 && menachot13_2_English[idx]) {
              enDh = menachot13_2_English[idx].dh;
              enBody = menachot13_2_English[idx].body;
            } else {
              const rawEn = enArray[idx] || '';
              const parsedEn = parseEnglishComment(rawEn);
              enDh = parsedEn.dh;
              enBody = parsedEn.body;
            }

            cleanRecords.push({
              tractate: 'Menachot',
              chapter: ch,
              mishnaSegment: m,
              chunkIndex: idx + 1,
              status: 'succeeded',
              hebrewDH: heDh,
              hebrewBody: commHtml,
              englishDH: enDh,
              englishBody: enBody
            });
          });
        }
      } catch (err) {
        console.error(`❌ Error fetching ${ref}: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 35));
    }
    console.log(`✅ Completed Chapter ${ch}/13`);
  }

  // 1. Save to output/Menachot.json
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);
  
  const jsonPath = path.join(outputDir, 'Menachot.json');
  fs.writeFileSync(jsonPath, JSON.stringify(cleanRecords, null, 2), 'utf8');
  console.log(`\n💾 Saved ${cleanRecords.length} records to output/Menachot.json`);

  // 2. Load directly into mishna.db
  const dbPath = path.join(__dirname, 'mishna.db');
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    db.run(`DELETE FROM comments WHERE tractate IN ('Menachot', 'Menachot')`, (err) => {
      if (err) console.error('Error clearing old comments:', err.message);
    });

    const stmt = db.prepare(`
      INSERT INTO comments (tractate, chapter, mishna, comment_index, status, hebrew_dh, hebrew_body, english_dh, english_body)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    cleanRecords.forEach((r) => {
      stmt.run(
        r.tractate,
        r.chapter,
        r.mishnaSegment,
        r.chunkIndex,
        r.status,
        r.hebrewDH,
        r.hebrewBody,
        r.englishDH,
        r.englishBody
      );
    });

    stmt.finalize(() => {
      console.log(`\n🎉 Database successfully updated with ${cleanRecords.length} Menachot comments!`);
      db.close();
    });
  });
}

processMenachot();
