const https = require('https');

function fetchSefariaApi(path) {
  return new Promise((resolve, reject) => {
    const url = `https://www.sefaria.org/api/${path}`;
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

async function findCommentaryLinks() {
  console.log('====================================================');
  console.log('   SEARCHING ALL COMMENTARY LINKS FOR BM 9:11       ');
  console.log('====================================================\n');

  try {
    const links = await fetchSefariaApi('links/Mishnah_Bava_Metzia.9.11');
    
    // Filter for commentary category links
    const commentaryLinks = links.filter(l => l.type === 'commentary' || l.category === 'Commentary');
    
    console.log(`Found ${commentaryLinks.length} commentary links total.\n`);

    for (const link of commentaryLinks) {
      console.log(`Ref: ${link.collectiveTitle?.en || link.index_title} -> Link Ref: ${link.ref}`);
      
      // Fetch English text for this linked commentary ref
      try {
        const textData = await fetchSefariaApi(`v3/texts/${encodeURIComponent(link.ref)}?version=english`);
        const enVer = textData.versions && textData.versions.find(v => v.actualLanguage === 'en' && v.text && v.text.length > 0);
        if (enVer) {
          console.log(`   ✅ HAS ENGLISH (${enVer.versionTitle}): ${JSON.stringify(enVer.text[0]).slice(0, 100)}...`);
        } else {
          console.log(`   ❌ No English text found under this ref`);
        }
      } catch (err) {
        console.log(`   ❌ Error fetching text: ${err.message}`);
      }
      console.log('----------------------------------------------------');
    }
  } catch (err) {
    console.error(`Error querying links: ${err.message}`);
  }
}

findCommentaryLinks();
