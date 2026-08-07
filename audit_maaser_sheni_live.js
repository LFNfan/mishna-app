const https = require('https');

// Official Mishna counts for Maaser Sheni (5 chapters, 57 total Mishnayot)
const maaserSheniChapterMishnayot = [
  7, 10, 14, 12, 14
];

function fetchSefariaText(ref, versionParam = '') {
  return new Promise((resolve, reject) => {
    let url = `https://www.sefaria.org/api/v3/texts/${encodeURIComponent(ref)}`;
    if (versionParam) {
      url += `?version=${encodeURIComponent(versionParam)}`;
    }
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

async function auditMaaserSheni() {
  console.log('====================================================');
  console.log('    AUDITING TRACTATE MAASER SHENI (5 CHAPTERS)     ');
  console.log('====================================================\n');

  let totalMishnayot = 0;
  let totalHebrewBlocks = 0;
  let totalEnglishBlocks = 0;
  const missingHebrewGaps = [];
  const missingEnglishGaps = [];

  for (let ch = 1; ch <= maaserSheniChapterMishnayot.length; ch++) {
    const maxM = maaserSheniChapterMishnayot[ch - 1];
    totalMishnayot += maxM;

    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Maaser_Sheni.${ch}.${m}`;
      try {
        const heData = await fetchSefariaText(ref, 'hebrew');
        let enData = await fetchSefariaText(ref, 'english');

        const heVersion = (heData.versions && heData.versions.find(v => v.text && v.text.length > 0)) || {};
        let enVersion = (enData.versions && enData.versions.find(v => v.text && v.text.length > 0)) || {};

        const heArray = Array.isArray(heVersion.text) ? heVersion.text : (heVersion.text ? [heVersion.text] : []);
        let enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);

        if (heArray.length > 0 && enArray.length === 0) {
          const fallbackData = await fetchSefariaText(ref, 'Bartenura on Mishnah, trans. by Rabbi Robert Alpert, 2020');
          enVersion = (fallbackData.versions && fallbackData.versions.find(v => v.text && v.text.length > 0)) || {};
          enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);
        }

        totalHebrewBlocks += heArray.length;
        totalEnglishBlocks += enArray.length;

        if (heArray.length === 0) {
          missingHebrewGaps.push(`Maaser Sheni ${ch}:${m}`);
          console.log(`ℹ️ No Hebrew Bartenura: Maaser Sheni ${ch}:${m}`);
        } else if (enArray.length === 0) {
          missingEnglishGaps.push(`Maaser Sheni ${ch}:${m}`);
          console.log(`⚠️ Hebrew present (${heArray.length}), missing English: Maaser Sheni ${ch}:${m}`);
        } else if (heArray.length !== enArray.length) {
          console.log(`⚡ Mismatch count at Maaser Sheni ${ch}:${m} (Heb: ${heArray.length}, En: ${enArray.length})`);
        }
      } catch (err) {
        console.error(`❌ Error fetching ${ref}: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 40));
    }
    console.log(`--- Chapter ${ch}/${maaserSheniChapterMishnayot.length} audited (${maxM} Mishnayot) ---`);
  }

  console.log('\n====================================================');
  console.log(`Total Mishnayot Audited     : ${totalMishnayot}`);
  console.log(`Total Hebrew Comment Blocks  : ${totalHebrewBlocks}`);
  console.log(`Total English Comment Blocks : ${totalEnglishBlocks}`);
  console.log(`Genuine Hebrew Gaps          : ${missingHebrewGaps.length} (${missingHebrewGaps.join(', ') || 'None'})`);
  console.log(`Missing English Gaps         : ${missingEnglishGaps.length}`);
  console.log('====================================================\n');
}

auditMaaserSheni();
