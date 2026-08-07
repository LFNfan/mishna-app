const https = require('https');
const fs = require('fs');
const path = require('path');

// Actual Mishna counts per chapter for Tahorot (93 total)
const tahorotChapterMishnayot = [9, 8, 8, 13, 9, 10, 9, 8, 9, 8];

function fetchSefariaRef(ref) {
  return new Promise((resolve, reject) => {
    const url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref)}`;
    https.get(url, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

async function updateTahorotJson() {
  console.log('====================================================');
  console.log('       RE-FETCHING & OVERWRITING TAHOROT.JSON       ');
  console.log('====================================================\n');

  const cleanRecords = [];

  for (let ch = 1; ch <= tahorotChapterMishnayot.length; ch++) {
    const maxM = tahorotChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Tahorot.${ch}.${m}`;
      try {
        const data = await fetchSefariaRef(ref);
        const heVersion = data.versions ? data.versions.find(v => v.language === 'he') : null;
        const enVersion = data.versions ? data.versions.find(v => v.language === 'en') : null;

        const heText = heVersion && heVersion.text ? (Array.isArray(heVersion.text) ? heVersion.text : [heVersion.text]) : [];
        const enText = enVersion && enVersion.text ? (Array.isArray(enVersion.text) ? enVersion.text : [enVersion.text]) : [];

        if (heText.length > 0) {
          heText.forEach((commHtml, idx) => {
            let dh = '';
            const dhMatch = commHtml.match(/^<b>(.*?)<\/b>/);
            if (dhMatch) {
              dh = dhMatch[1].replace(/[:\.]/g, '').trim();
            }

            cleanRecords.push({
              tractate: 'Tahorot',
              chapter: ch,
              mishnaSegment: m,
              chunkIndex: idx + 1,
              status: 'succeeded',
              hebrewDH: dh,
              hebrewBody: commHtml,
              englishDH: '',
              englishBody: enText[idx] || ''
            });
          });
          console.log(`✅ Fetched Tahorot Ch ${ch}:${m} (${heText.length} comment blocks)`);
        } else {
          // Explicitly record genuine gaps (like 2:5 and 5:4)
          console.log(`ℹ️ Genuine gap logged: Tahorot Ch ${ch}:${m}`);
        }
      } catch (err) {
        console.error(`❌ Error fetching ${ref}: ${err.message}`);
      }
      // Brief delay to be polite to Sefaria's server
      await new Promise(r => setTimeout(r, 80));
    }
  }

  // Find and overwrite Tahorot.json
  const possiblePaths = [
    path.join(__dirname, 'Tahorot.json'),
    path.join(__dirname, 'data', 'Tahorot.json'),
    path.join(__dirname, 'server', 'data', 'Tahorot.json')
  ];

  let targetPath = possiblePaths.find(p => fs.existsSync(p)) || possiblePaths[0];

  fs.writeFileSync(targetPath, JSON.stringify(cleanRecords, null, 2), 'utf8');

  console.log('\n====================================================');
  console.log(`🎉 Done! Wrote ${cleanRecords.length} structured comments to:`);
  console.log(`👉 ${targetPath}`);
  console.log('====================================================\n');
}

updateTahorotJson();
