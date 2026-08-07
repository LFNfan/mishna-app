const https = require('https');

// Official Mishna counts for Kinnim (3 chapters, 22 total Mishnayot)
const kinnimChapterMishnayot = [
  4, 5, 13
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

async function auditKinnim() {
  console.log('====================================================');
  console.log('       AUDITING TRACTATE KINNIM (3 CHAPTERS)        ');
  console.log('====================================================\n');

  let totalMishnayot = 0;
  let totalHebrewBlocks = 0;
  let totalEnglishBlocks = 0;
  const missingHebrewGaps = [];
  const missingEnglishGaps = [];

  for (let ch = 1; ch <= kinnimChapterMishnayot.length; ch++) {
    const maxM = kinnimChapterMishnayot[ch - 1];
    totalMishnayot += maxM;

    for (let m = 1; m <= maxM; m++) {
      const ref = `Bartenura_on_Mishnah_Kinnim.${ch}.${m}`;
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
          missingHebrewGaps.push(`Kinnim ${ch}:${m}`);
          console.log(`ℹ️ No Hebrew Bartenura: Kinnim ${ch}:${m}`);
        } else if (enArray.length === 0) {
          missingEnglishGaps.push(`Kinnim ${ch}:${m}`);
          console.log(`⚠️ Hebrew present (${heArray.length}), missing English: Kinnim ${ch}:${m}`);
        } else if (heArray.length !== enArray.length) {
          console.log(`⚡ Mismatch count at Kinnim ${ch}:${m} (Heb: ${heArray.length}, En: ${enArray.length})`);
        }
      } catch (err) {
        console.error(`❌ Error fetching ${ref}: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 40));
    }
    console.log(`--- Chapter ${ch}/${kinnimChapterMishnayot.length} audited (${maxM} Mishnayot) ---`);
  }

  console.log('\n====================================================');
  console.log(`Total Mishnayot Audited     : ${totalMishnayot}`);
  console.log(`Total Hebrew Comment Blocks  : ${totalHebrewBlocks}`);
  console.log(`Total English Comment Blocks : ${totalEnglishBlocks}`);
  console.log(`Genuine Hebrew Gaps          : ${missingHebrewGaps.length} (${missingHebrewGaps.join(', ') || 'None'})`);
  console.log(`Missing English Gaps         : ${missingEnglishGaps.length}`);
  console.log('====================================================\n');
}

auditKinnim();
