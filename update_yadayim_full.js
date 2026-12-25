const https = require('https');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Official Mishna counts per chapter for Yadayim (22 total Mishnayot)
const yadayimChapterMishnayot = [
  5, 4, 5, 8
];

// Custom English translations for Yadayim 3:5 (4 comments)
const yadayim3_5_English = [
  {
    dh: "כפרשת ויהי בנוסע הארון",
    body: "because since that portion (Numbers 10:35-36) is considered like a Scroll (i.e., book of the Torah) by itself. And similarly, they stated in the Midrash Yelamdenu [regarding] (Proverbs 9:1): “[Wisdom has built her house,] She has shewn her seven pillars,” these are seven Scrolls of the Torah, since the book [of] “And God spoke” (i.e., referring to the Book of Numbers) was divided into three parts, and [there are] four other books (i.e., Genesis, Exodus, Leviticus and Deuteronomy), hence there are seven [books of the Torah]. (see Talmud Shabbat 116a and especially the first Tosafot that explains this Midrash on how the Israelites left Mount Sinai in a desire to discard their learning.)"
  },
  {
    dh: "מגילה שכתוב בה",
    body: "that is to say a writing sheet [which contains several columns] of a Torah scroll, since eighty five letters were written in it, it became sanctified and defiles the hands."
  },
  {
    dh: "קהלת",
    body: "Kohelet does not render the hands impure. This is because its wisdom is [King] Solomon's, and was not said through divine revelation:"
  },
  {
    dh: "כדברי בן עזאי כך נחלקו וכך גמרו",
    body: "and this is the Halakha."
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

async function processYadayim() {
  console.log('====================================================');
  console.log('      FETCHING & ALIGNING YADAYIM (4 CHAPTERS)      ');
  console.log('====================================================\n');

  const cleanRecords = [];

  for (let ch = 1; ch <= yadayimChapterMishnayot.length; ch++) {
    const maxM = yadayimChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Yadayim.${ch}.${m}`;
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

            // Use custom provided English for Yadayim 3:5
            if (ch === 3 && m === 5 && yadayim3_5_English[idx]) {
              enDh = yadayim3_5_English[idx].dh;
              enBody = yadayim3_5_English[idx].body;
            } else {
              const rawEn = enArray[idx] || '';
              const parsedEn = parseEnglishComment(rawEn);
              enDh = parsedEn.dh;
              enBody = parsedEn.body;
            }

            cleanRecords.push({
              tractate: 'Yadayim',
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
    console.log(`✅ Completed Chapter ${ch}/4`);
  }

  // 1. Save to output/Yadayim.json
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);
  
  const jsonPath = path.join(outputDir, 'Yadayim.json');
  fs.writeFileSync(jsonPath, JSON.stringify(cleanRecords, null, 2), 'utf8');
  console.log(`\n💾 Saved ${cleanRecords.length} records to output/Yadayim.json`);

  // 2. Load directly into mishna.db
  const dbPath = path.join(__dirname, 'mishna.db');
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    db.run(`DELETE FROM comments WHERE tractate IN ('Yadayim', 'Yadayim')`, (err) => {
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
      console.log(`\n🎉 Database successfully updated with ${cleanRecords.length} Yadayim comments!`);
      db.close();
    });
  });
}

processYadayim();
