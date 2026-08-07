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

async function inspectVersions() {
  console.log('====================================================');
  console.log('      INSPECTING ALL ENGLISH VERSIONS FOR BM 9:11   ');
  console.log('====================================================\n');

  const ref = 'Bartenura_on_Mishnah_Bava_Metzia.9.11';
  const data = await fetchSefariaText(ref);

  if (data.versions) {
    console.log(`Found ${data.versions.length} versions for ${ref}:\n`);
    data.versions.forEach((v, i) => {
      console.log(`--- Version ${i + 1} ---`);
      console.log(`Title    : ${v.versionTitle}`);
      console.log(`Language : ${v.actualLanguage}`);
      console.log(`Has Text : ${v.text && v.text.length > 0 ? `YES (${v.text.length} blocks)` : 'NO'}`);
      if (v.text && v.text.length > 0) {
        console.log(`Sample   : ${JSON.stringify(v.text[0]).slice(0, 100)}...`);
      }
      console.log('');
    });
  } else {
    console.log('No versions found.');
  }
}

inspectVersions();
