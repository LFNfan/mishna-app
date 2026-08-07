const https = require('https');

// Official Mishna counts for Niddah (10 chapters, 79 total Mishnayot)
const niddahChapterMishnayot = [
  7, 7, 7, 7, 9, 14, 5, 4, 11, 8
];

function fetchSefariaText(ref, lang) {
  return new Promise((resolve, reject) => {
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

async function auditNiddah() {
  console.log('====================================================');
  console.log('       AUDITING TRACTATE NIDDAH (10 CHAPTERS)       ');
  console.log('====================================================\n');

  let totalMishnayot = 0;
  let totalHebrewBlocks = 0;
  let totalEnglishBlocks = 0;
  const missingHebrewGaps = [];
  const missingEnglishGaps = [];

  for (let ch = 1; ch <= niddahChapterMishnayot.length; ch++) {
    const maxM = niddahChapterMishnayot[ch - 1];
    totalMishnayot += maxM;

    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Niddah.${ch}.${m}`;
      try {
        const heData = await fetchSefariaText(ref, 'hebrew');
        const enData = await fetchSefariaText(ref, 'english');

        const heVersion = (heData.versions && heData.versions.find(v => v.text && v.text.length > 0)) || {};
        const enVersion = (enData.versions && enData.versions.find(v => v.text && v.text.length > 0)) || {};

        const heArray = Array.isArray(heVersion.text) ? heVersion.text : (heVersion.text ? [heVersion.text] : []);
        const enArray = Array.isArray(enVersion.text) ? enVersion.text : (enVersion.text ? [enVersion.text] : []);

        totalHebrewBlocks += heArray.length;
        totalEnglishBlocks += enArray.length;

        if (heArray.length === 0) {
          missingHebrewGaps.push(`Niddah ${ch}:${m}`);
          console.log(`ℹ️ No Hebrew Bartenura: Niddah ${ch}:${m}`);
        } else if (enArray.length === 0) {
          missingEnglishGaps.push(`Niddah ${ch}:${m}`);
          console.log(`⚠️ Hebrew present (${heArray.length}), missing English: Niddah ${ch}:${m}`);
        } else if (heArray.length !== enArray.length) {
          console.log(`⚡ Mismatch count at Niddah ${ch}:${m} (Heb: ${heArray.length}, En: ${enArray.length})`);
        }
      } catch (err) {
        console.error(`❌ Error fetching ${ref}: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 40));
    }
    console.log(`--- Chapter ${ch}/${niddahChapterMishnayot.length} audited (${maxM} Mishnayot) ---`);
  }

  console.log('\n====================================================');
  console.log(`Total Mishnayot Audited     : ${totalMishnayot}`);
  console.log(`Total Hebrew Comment Blocks  : ${totalHebrewBlocks}`);
  console.log(`Total English Comment Blocks : ${totalEnglishBlocks}`);
  console.log(`Genuine Hebrew Gaps          : ${missingHebrewGaps.length} (${missingHebrewGaps.join(', ') || 'None'})`);
  console.log(`Missing English Gaps         : ${missingEnglishGaps.length}`);
  console.log('====================================================\n');
}

auditNiddah();
