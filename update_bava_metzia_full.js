const https = require('https');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Mishna counts per chapter for Bava Metzia (101 total Mishnayot)
const bavaMetziaChapterMishnayot = [
  8, 11, 12, 12, 11, 8, 11, 9, 13, 6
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

  // 1. Check for <b>...</b> HTML tags
  const bTagMatch = cleaned.match(/^<b>(.*?)<\/b>:?\s*(.*)/s);
  if (bTagMatch) {
    extractedDh = bTagMatch[1].replace(/<[^>]*>/g, '').replace(/[:\.]/g, '').trim();
    cleaned = bTagMatch[2].trim();
  } else {
    // 2. Check for dash separators (handles Hebrew DH inside English entries like "שכיר יום גובה כל הלילה – that is...")
    const dashMatch = cleaned.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
    if (dashMatch) {
      extractedDh = dashMatch[1].replace(/<[^>]*>/g, '').replace(/[:\.]/g, '').trim();
      cleaned = dashMatch[2].trim();
    }
  }

  cleaned = cleaned.replace(/<[^>]*>/g, '').trim();
  return { dh: extractedDh, body: cleaned };
}

async function processBavaMetzia() {
  console.log('====================================================');
  console.log('   FETCHING & ALIGNING BAVA METZIA (10 CHAPTERS)    ');
  console.log('====================================================\n');

  const cleanRecords = [];

  for (let ch = 1; ch <= bavaMetziaChapterMishnayot.length; ch++) {
    const maxM = bavaMetziaChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Bava_Metzia.${ch}.${m}`;
      try {
        // Fetch explicit Hebrew and primary English versions
        const heData = await fetchSefariaText(ref, 'hebrew');
        let enData = await fetchSefariaText(ref, 'english');

        let heVersion = (heData.versions && heData.versions.find(v => v.text && v.text.length > 0)) || {};
        let enVersion = (enData.versions && enData.versions.find(v => v.text && v.text.length > 0)) || {};

        let heArray = Array.isArray(heVersion.text) ? heVersion.text : (heVersion.text ? [heVersion.text] : []);
        let enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);

        // Fallback for English if missing (e.g. 9:11-13 using Robert Alpert translation)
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

            const rawEn = enArray[idx] || '';
            const parsedEn = parseEnglishComment(rawEn);

            cleanRecords.push({
              tractate: 'Bava_Metzia',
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
    console.log(`✅ Completed Chapter ${ch}/10`);
  }

  // 1. Save to output/Bava_Metzia.json
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);
  
  const jsonPath = path.join(outputDir, 'Bava_Metzia.json');
  fs.writeFileSync(jsonPath, JSON.stringify(cleanRecords, null, 2), 'utf8');
  console.log(`\n💾 Saved ${cleanRecords.length} records to output/Bava_Metzia.json`);

  // 2. Load directly into mishna.db
  const dbPath = path.join(__dirname, 'mishna.db');
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    db.run(`DELETE FROM comments WHERE tractate IN ('Bava Metzia', 'Bava_Metzia')`, (err) => {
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
      console.log(`\n🎉 Database successfully updated with ${cleanRecords.length} Bava_Metzia comments!`);
      db.close();
    });
  });
}

processBavaMetzia();
