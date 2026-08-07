const https = require('https');

function fetchSefariaText(ref) {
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

async function testRefs() {
  console.log('====================================================');
  console.log('       DIAGNOSING AVOT CHAPTER 6 COMMENTARY         ');
  console.log('====================================================\n');

  const candidates = [
    'Rashi_on_Pirkei_Avot.6.1',
    'Rashi_on_Mishnah_Avot.6.1',
    'Rashi_on_Avot.6.1',
    'Machzor_Vitry_on_Pirkei_Avot.6.1'
  ];

  for (const ref of candidates) {
    try {
      const data = await fetchSefariaText(ref);
      const hasText = data.versions && data.versions.some(v => v.text && v.text.length > 0);
      console.log(`Ref: ${ref.padEnd(35)} -> ${hasText ? '✅ FOUND DATA' : '❌ Empty'}`);
      if (hasText) {
        const sampleVersion = data.versions.find(v => v.text && v.text.length > 0);
        console.log(`   Sample (${sampleVersion.actualLanguage}):`, JSON.stringify(sampleVersion.text).slice(0, 100));
      }
    } catch (e) {
      console.log(`Ref: ${ref.padEnd(35)} -> ❌ Error: ${e.message}`);
    }
  }
}

testRefs();
