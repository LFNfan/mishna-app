const https = require('https');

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

function parseEnglishComment(rawText) {
  if (!rawText) return { dh: '', body: '' };

  // Split at dash (– or - or —)
  const dashSplit = rawText.split(/\s*[\u2013\u2014\-]\s*/);
  if (dashSplit.length > 1) {
    const dhCandidate = dashSplit[0].trim();
    const bodyCandidate = dashSplit.slice(1).join(' – ').trim();
    return { dh: dhCandidate, body: bodyCandidate };
  }

  return { dh: '', body: rawText.trim() };
}

async function testAlign() {
  console.log('=== TESTING ALIGNMENT FOR TAHAROT 3:5 ===\n');

  const ref = 'Bartenura_on_Mishnah_Tahorot.3.5';
  const data = await fetchSefariaRef(ref);

  // Find non-empty versions
  const heVersion = data.versions.find(v => (v.language === 'he' || v.actualLanguage === 'he') && v.text && v.text.length > 0);
  const enVersion = data.versions.find(v => (v.language === 'en' || v.actualLanguage === 'en') && v.text && v.text.length > 0);

  const heArray = heVersion && heVersion.text ? (Array.isArray(heVersion.text) ? heVersion.text : [heVersion.text]) : [];
  const enArray = enVersion && enVersion.text ? (Array.isArray(enVersion.text) ? enVersion.text : [enVersion.text]) : [];

  console.log(`Hebrew Version Title : ${heVersion ? heVersion.versionTitle : 'NOT FOUND'}`);
  console.log(`English Version Title: ${enVersion ? enVersion.versionTitle : 'NOT FOUND'}`);
  console.log(`Hebrew Comments Count : ${heArray.length}`);
  console.log(`English Comments Count: ${enArray.length}\n`);

  const maxLen = Math.max(heArray.length, enArray.length);

  for (let i = 0; i < maxLen; i++) {
    const rawHe = heArray[i] || '(No Hebrew)';
    const rawEn = enArray[i] || '';
    const parsedEn = parseEnglishComment(rawEn);

    let heDh = '';
    const dhMatch = rawHe.match(/^<b>(.*?)<\/b>/);
    if (dhMatch) heDh = dhMatch[1].replace(/[:\.]/g, '').trim();

    console.log(`[Comment #${i + 1}]`);
    console.log(`  Hebrew DH   : ${heDh}`);
    console.log(`  English DH  : ${parsedEn.dh}`);
    console.log(`  English Text: ${parsedEn.body ? parsedEn.body.substring(0, 80) + '...' : '(EMPTY)'}`);
    console.log('----------------------------------------------------');
  }
}

testAlign();
