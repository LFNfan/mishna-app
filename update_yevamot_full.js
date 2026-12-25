const https = require('https');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Mishna counts per chapter for Yevamot (128 total Mishnayot across 16 chapters)
const yevamotChapterMishnayot = [
  4, 10, 10, 13, 6, 6, 6, 6, 6, 9, 7, 6, 13, 9, 10, 7
];

function fetchSefariaText(ref, lang) {
  return new Promise((resolve, reject) => {
    const url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref)}?version=${lang}`;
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

function cleanEnglishText(rawText) {
  if (!rawText) return { dh: '', body: '' };

  let cleaned = rawText.trim();
  let extractedDh = '';

  // Check if text is actually Hebrew (un-translated content)
  const containsHebrew = /[\u0590-\u05FF]/.test(cleaned);

  // Extract DH from <b> tag if present
  const bTagMatch = cleaned.match(/^<b>(.*?)<\/b>:?\s*(.*)/s);
  if (bTagMatch) {
    extractedDh = bTagMatch[1].replace(/<[^>]*>/g, '').replace(/[:\.]/g, '').trim();
    cleaned = bTagMatch[2].trim();
  } else {
    // Fallback to dash separator
    const dashMatch = cleaned.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
    if (dashMatch) {
      extractedDh = dashMatch[1].trim();
      cleaned = dashMatch[2].trim();
    }
  }

  // Strip stray HTML tags
  cleaned = cleaned.replace(/<[^>]*>/g, '').trim();

  // If the whole body ended up being Hebrew text in the English slot, reset English body/DH
  if (containsHebrew && !/[a-zA-Z]/.test(cleaned)) {
    return { dh: '', body: '' };
  }

  return { dh: extractedDh, body: cleaned };
}

async function processYevamot() {
  console.log('====================================================');
  console.log('     FETCHING & ALIGNING YEVAMOT (16 CHAPTERS)      ');
  console.log('====================================================\n');

  const cleanRecords = [];

  for (let ch = 1; ch <= yevamotChapterMishnayot.length; ch++) {
    const maxM = yevamotChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Yevamot.${ch}.${m}`;
      try {
        const heData = await fetchSefariaText(ref, 'hebrew');
        const enData = await fetchSefariaText(ref, 'english');

        const heVersion = (heData.versions && heData.versions.find(v => v.text && v.text.length > 0)) || {};
        const enVersion = (enData.versions && enData.versions.find(v => v.text && v.text.length > 0)) || {};

        const heArray = Array.isArray(heVersion.text) ? heVersion.text : (heVersion.text ? [heVersion.text] : []);
        const enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);

        if (heArray.length > 0) {
          heArray.forEach((commHtml, idx) => {
            let heDh = '';
            const dhMatch = commHtml.match(/^<b>(.*?)<\/b>/);
            if (dhMatch) {
              heDh = dhMatch[1].replace(/[:\.]/g, '').trim();
            }

            const rawEn = enArray[idx] || '';
            const parsedEn = cleanEnglishText(rawEn);

            cleanRecords.push({
              tractate: 'Yevamot',
              chapter: ch,
              mishnaSegment: m,
              chunkIndex: idx + 1,
              status: 'succeeded',
              hebrewDH: heDh,
              hebrewBody: commHtml,
              englishDH: parsedEn.dh,
              englishBody: parsedEn.body
            });
          });
        }
      } catch (err) {
        console.error(`❌ Error fetching ${ref}: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 35));
    }
    console.log(`✅ Completed Chapter ${ch}/16`);
  }

  // 1. Save to output/Yevamot.json
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);
  
  const jsonPath = path.join(outputDir, 'Yevamot.json');
  fs.writeFileSync(jsonPath, JSON.stringify(cleanRecords, null, 2), 'utf8');
  console.log(`\n💾 Saved ${cleanRecords.length} records to output/Yevamot.json`);

  // 2. Load directly into mishna.db
  const dbPath = path.join(__dirname, 'mishna.db');
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    db.run(`DELETE FROM comments WHERE tractate = 'Yevamot'`, (err) => {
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
      console.log(`\n🎉 Database successfully updated with ${cleanRecords.length} Yevamot dual-language comments!`);
      db.close();
    });
  });
}

processYevamot();
