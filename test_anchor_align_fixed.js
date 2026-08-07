const https = require('https');

function fetchSefariaText(ref, lang) {
  return new Promise((resolve, reject) => {
    // Sefaria v3 endpoint for specific language text version
    const url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref)}?version=${lang}`;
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

async function alignByAnchors(ch, m) {
  const ref = `Bartenura_on_Mishnah_Tahorot.${ch}.${m}`;
  console.log(`\n====================================================`);
  console.log(`     TESTING ANCHOR ALIGNMENT FOR TAHAROT ${ch}:${m}`);
  console.log(`====================================================`);

  const heData = await fetchSefariaText(ref, 'hebrew');
  const enData = await fetchSefariaText(ref, 'english');

  // Extract text array from primary version or root fallback
  const heVersion = (heData.versions && heData.versions.find(v => v.text && v.text.length > 0)) || {};
  const enVersion = (enData.versions && enData.versions.find(v => v.text && v.text.length > 0)) || {};

  const heComments = Array.isArray(heVersion.text) ? heVersion.text : (heVersion.text ? [heVersion.text] : []);
  const enComments = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);

  console.log(`Hebrew Comments Count: ${heComments.length}`);
  console.log(`Raw English Array Count: ${enComments.length}\n`);

  heComments.forEach((h, idx) => {
    const dhMatch = h.match(/^<b>(.*?)<\/b>/);
    const rawDh = dhMatch ? dhMatch[1] : '';

    const rawEn = enComments[idx] || '(No English available)';
    
    let enDh = '';
    let enBody = rawEn;

    // Split at the main en-dash following the initial Hebrew DH in English
    const dashMatch = rawEn.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
    if (dashMatch) {
      enDh = dashMatch[1].trim();
      enBody = dashMatch[2].trim();
    }

    console.log(`[Comment #${idx + 1}]`);
    console.log(`  Hebrew DH   : ${rawDh}`);
    console.log(`  English DH  : ${enDh || '(None)'}`);
    console.log(`  English Body: ${enBody.substring(0, 120)}...`);
    console.log('----------------------------------------------------');
  });
}

async function runTest() {
  await alignByAnchors(3, 5);
  await alignByAnchors(5, 3);
}

runTest();
