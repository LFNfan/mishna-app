const https = require('https');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Real Mishna counts per chapter for Parah (95 actual Mishnayot)
const parahChapterMishnayot = [
  4, 5, 11, 4, 9, 5, 12, 11, 9, 6,
  9, 11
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

function parseEnglishComment(rawText) {
  if (!rawText) return { dh: '', body: '' };
  
  const dashMatch = rawText.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
  if (dashMatch) {
    return {
      dh: dashMatch[1].trim(),
      body: dashMatch[2].trim()
    };
  }
  return { dh: '', body: rawText.trim() };
}

async function processParah() {
  console.log('====================================================');
  console.log('    FETCHING & ALIGNING PARAH (12 CHAPTERS)         ');
  console.log('====================================================\n');

  const cleanRecords = [];

  for (let ch = 1; ch <= parahChapterMishnayot.length; ch++) {
    const maxM = parahChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Parah.${ch}.${m}`;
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
            const parsedEn = parseEnglishComment(rawEn);

            cleanRecords.push({
              tractate: 'Parah',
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
    console.log(`✅ Completed Chapter ${ch}/12`);
  }

  // 1. Save to output/Parah.json
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);
  
  const jsonPath = path.join(outputDir, 'Parah.json');
  fs.writeFileSync(jsonPath, JSON.stringify(cleanRecords, null, 2), 'utf8');
  console.log(`\n💾 Saved ${cleanRecords.length} records to output/Parah.json`);

  // 2. Load directly into mishna.db
  const dbPath = path.join(__dirname, 'mishna.db');
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    db.run(`DELETE FROM comments WHERE tractate = 'Parah'`, (err) => {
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
      console.log(`\n🎉 Database successfully updated with ${cleanRecords.length} Parah dual-language comments!`);
      db.close();
    });
  });
}

processParah();
