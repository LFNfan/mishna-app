const https = require('https');

function fetchSefariaUrl(urlPath) {
  return new Promise((resolve, reject) => {
    const url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(urlPath)}`;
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

async function checkFallback() {
  console.log('====================================================');
  console.log('     CHECKING COMMENTARY FALLBACK FOR BM 9:11       ');
  console.log('====================================================\n');

  // Query general commentary objects on the Mishna verse itself
  const url = 'Mishnah_Bava_Metzia.9.11';
  const data = await fetchSefariaUrl(url);

  if (data.versions) {
    console.log(`Found ${data.versions.length} versions for ${url}:\n`);
    data.versions.forEach((v, i) => {
      if (v.actualLanguage === 'en' && v.text && v.text.length > 0) {
        console.log(`--- English Version ${i + 1} ---`);
        console.log(`Title  : ${v.versionTitle}`);
        console.log(`Sample : ${JSON.stringify(v.text).slice(0, 150)}...\n`);
      }
    });
  }
}

checkFallback();
