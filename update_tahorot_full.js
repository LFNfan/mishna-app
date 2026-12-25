const https = require('https');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Mishna counts per chapter for Tahorot (93 total)
const tahorotChapterMishnayot = [9, 8, 8, 13, 9, 10, 9, 8, 9, 8];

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
  
  // Split at the main en-dash or em-dash after the Hebrew DH marker
  const dashMatch = rawText.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
  if (dashMatch) {
    return {
      dh: dashMatch[1].trim(),
      body: dashMatch[2].trim()
    };
  }
  return { dh: '', body: rawText.trim() };
}

async function processTahorot() {
  console.log('====================================================');
  console.log('   FETCHING & ALIGNING FULL TAHOROT (HEBREW + EN)   ');
  console.log('====================================================\n');

  const cleanRecords = [];

  for (let ch = 1; ch <= tahorotChapterMishnayot.length; ch++) {
    const maxM = tahorotChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Tahorot.${ch}.${m}`;
      try {
        const heData = await fetchSefariaText(ref, 'hebrew');
        const enData = await fetchSefariaText(ref, 'english');

        const heVersion = (heData.versions && heData.versions.find(v => v.text && v.text.length > 0)) || {};
        const enVersion = (enData.versions && enData.versions.find(v => v.text && v.text.length > 0)) || {};

        const heArray = Array.isArray(heVersion.text) ? heVersion.text : (heVersion.text ? [heVersion.text] : []);
        const enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);

        if (heArray.length > 0) {
          heArray.forEach((commHtml, idx) => {
            // Extract Hebrew DH
            let heDh = '';
            const dhMatch = commHtml.match(/^<b>(.*?)<\/b>/);
            if (dhMatch) {
              heDh = dhMatch[1].replace(/[:\.]/g, '').trim();
            }

            const rawEn = enArray[idx] || '';
            const parsedEn = parseEnglishComment(rawEn);

            cleanRecords.push({
              tractate: 'Tahorot',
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
          console.log(`✅ Synced Tahorot Ch ${ch}:${m} (${heArray.length} aligned blocks)`);
        } else {
          console.log(`ℹ️ Genuine gap logged: Tahorot Ch ${ch}:${m}`);
        }
      } catch (err) {
        console.error(`❌ Error fetching ${ref}: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 60));
    }
  }

  // 1. Save to output/Tahorot.json
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);
  
  const jsonPath = path.join(outputDir, 'Tahorot.json');
  fs.writeFileSync(jsonPath, JSON.stringify(cleanRecords, null, 2), 'utf8');
  console.log(`\n💾 Saved ${cleanRecords.length} records to output/Tahorot.json`);

  // 2. Load directly into mishna.db
  const dbPath = path.join(__dirname, 'mishna.db');
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    db.run(`DELETE FROM comments WHERE tractate = 'Tahorot'`, (err) => {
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
      console.log(`\n🎉 Database successfully updated with ${cleanRecords.length} dual-language comments!`);
      db.close();
    });
  });
}

processTahorot();
