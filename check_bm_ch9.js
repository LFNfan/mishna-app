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

async function inspectCh9() {
  console.log('====================================================');
  console.log('      INSPECTING BAVA METZIA CHAPTER 9 (9:10-13)    ');
  console.log('====================================================\n');

  for (let m = 10; m <= 13; m++) {
    const ref = `Bartenura_on_Mishnah_Bava_Metzia.9.${m}`;
    try {
      const data = await fetchSefariaText(ref);
      const heVer = data.versions && data.versions.find(v => v.actualLanguage === 'he' && v.text && v.text.length > 0);
      const enVer = data.versions && data.versions.find(v => v.actualLanguage === 'en' && v.text && v.text.length > 0);

      console.log(`Ref: ${ref}`);
      console.log(`  Hebrew  : ${heVer ? `✅ ${heVer.text.length} blocks` : '❌ Empty'}`);
      console.log(`  English : ${enVer ? `✅ ${enVer.text.length} blocks` : '❌ Empty'}`);
      if (heVer) {
        console.log(`  Sample  : ${JSON.stringify(heVer.text[0]).slice(0, 90)}...\n`);
      } else {
        console.log('');
      }
    } catch (e) {
      console.error(`Error fetching ${ref}: ${e.message}`);
    }
  }
}

inspectCh9();
