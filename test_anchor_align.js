const https = require('https');

function fetchSefariaRef(ref) {
  return new Promise((resolve, reject) => {
    const url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref)}?version=all`;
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

// Clean nikud/punctuation from Hebrew text for robust string matching
function cleanHebrew(text) {
  return text.replace(/[\u0591-\u05C7:\.\,\"\']/g, '').trim();
}

async function alignByAnchors(ch, m) {
  const ref = `Bartenura_on_Mishnah_Tahorot.${ch}.${m}`;
  console.log(`\n====================================================`);
  console.log(`     TESTING ANCHOR ALIGNMENT FOR TAHAROT ${ch}:${m}`);
  console.log(`====================================================`);

  const data = await fetchSefariaRef(ref);

  const heVersion = data.versions.find(v => (v.language === 'he' || v.actualLanguage === 'he') && v.text && v.text.length > 0);
  const enVersion = data.versions.find(v => (v.language === 'en' || v.actualLanguage === 'en') && v.text && v.text.length > 0);

  const heComments = heVersion && heVersion.text ? (Array.isArray(heVersion.text) ? heVersion.text : [heVersion.text]) : [];
  const enComments = enVersion && enVersion.text ? (Array.isArray(enVersion.text) ? enVersion.text : [enVersion.text]) : [];

  console.log(`Hebrew Comments Count: ${heComments.length}`);
  console.log(`Raw English Array Count: ${enComments.length}\n`);

  // Extract clean Hebrew DH anchors
  const anchors = heComments.map(h => {
    const match = h.match(/^<b>(.*?)<\/b>/);
    const rawDh = match ? match[1] : '';
    return {
      rawDh: rawDh,
      cleanDh: cleanHebrew(rawDh),
      fullHebrew: h
    };
  });

  // Map each Hebrew anchor to its corresponding English text
  anchors.forEach((anchor, idx) => {
    // Sefaria often places the corresponding English comment at the same array index
    const rawEn = enComments[idx] || '(No English available)';
    
    // Extract English DH vs Body (split on the main en-dash following the initial Hebrew DH)
    let enDh = '';
    let enBody = rawEn;

    const dashMatch = rawEn.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
    if (dashMatch) {
      enDh = dashMatch[1].trim();
      enBody = dashMatch[2].trim();
    }

    console.log(`[Comment #${idx + 1}]`);
    console.log(`  Hebrew DH   : ${anchor.rawDh}`);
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
