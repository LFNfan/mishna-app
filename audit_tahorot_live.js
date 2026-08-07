const https = require('https');

// Helper to fetch JSON from Sefaria API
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

// Chapter counts for Tahorot (10 chapters)
const tahorotChapterMishnayot = [11, 8, 8, 13, 9, 10, 9, 8, 9, 8];

async function auditTahorot() {
  console.log('====================================================');
  console.log('       AUDITING BARTENURA ON TAHOROT (LIVE API)     ');
  console.log('====================================================\n');

  let totalMishnayot = 0;
  let missingCount = 0;

  for (let ch = 1; ch <= tahorotChapterMishnayot.length; ch++) {
    const maxM = tahorotChapterMishnayot[ch - 1];
    for (let m = 1; m <= maxM; m++) {
      totalMishnayot++;
      const ref = `Bartenura_on_Mishnah_Tahorot.${ch}.${m}`;
      try {
        const data = await fetchSefariaRef(ref);
        const heVersion = data.versions ? data.versions.find(v => v.language === 'he') : null;
        
        const hasText = heVersion && heVersion.text && heVersion.text.length > 0;
        
        if (!hasText) {
          missingCount++;
          console.log(`❌ Missing Bartenura: Tahorot Ch ${ch}:${m}`);
        } else {
          const itemCount = Array.isArray(heVersion.text) ? heVersion.text.length : 1;
          console.log(`✅ Tahorot Ch ${ch}:${m} - Found ${itemCount} Bartenura comment(s)`);
        }
      } catch (err) {
        console.error(`⚠️ Error fetching ${ref}: ${err.message}`);
      }
      // Small pause to avoid hitting rate limits
      await new Promise(r => setTimeout(r, 100));
    }
  }

  console.log('\n====================================================');
  console.log(`Total Mishnayot Scanned: ${totalMishnayot}`);
  console.log(`Total Gaps on Sefaria API: ${missingCount}`);
  console.log('====================================================\n');
}

auditTahorot();
