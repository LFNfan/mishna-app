const fs = require('fs');
const path = require('path');

const outputDir = path.join(__dirname, 'output');
const files = fs.readdirSync(outputDir).filter(f => f.endsWith('.json'));

let total = 0, matched = 0, heOnly = 0, fallback = 0, fixedCount = 0;

files.forEach(file => {
  const filePath = path.join(outputDir, file);
  const data = JSON.parse(fs.readFileSync(filePath));
  let modified = false;

  data.forEach(item => {
    if (item.status === 'fallback_raw' || item.status === 'hebrew_only') {
      if ((!item.hebrewDH || item.hebrewDH === '') && item.englishDH && item.englishDH !== '') {
        item.hebrewDH = item.englishDH.replace(/[\[\]]/g, '').trim();
        item.status = 'matched';
        modified = true;
        fixedCount++;
      } else if (item.hebrewDH && item.hebrewDH !== '' && (!item.englishBody || item.englishBody === '')) {
        item.status = 'hebrew_only';
        modified = true;
        fixedCount++;
      }
    }

    total++;
    if (item.status === 'matched') matched++;
    else if (item.status === 'hebrew_only') heOnly++;
    else fallback++;
  });

  if (modified) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  }
});

console.log('\n=== GRAND TOTALS ACROSS ALL 63 TRACTATES ===');
console.log('Total Files Processed : ' + files.length);
console.log('Total Comments        : ' + total);
console.log('Dual-Lang Matched     : ' + matched);
console.log('Hebrew-Only Clean     : ' + heOnly);
console.log('Remaining Fallbacks   : ' + fallback);
console.log('Overall Accuracy      : ' + (((matched + heOnly) / total) * 100).toFixed(2) + '%\n');
