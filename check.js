const fs = require('fs');
const path = require('path');

const outputDir = path.join(__dirname, 'output');

if (!fs.existsSync(outputDir)) {
  console.log("No output directory found yet. Is the download running?");
  process.exit(1);
}

const files = fs.readdirSync(outputDir).filter(f => f.endsWith('.json'));
let matched = 0;
let fallback = 0;
const fallbacksList = [];

files.forEach(file => {
  const filePath = path.join(outputDir, file);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

  data.forEach(item => {
    if (item.status === 'matched') {
      matched++;
    } else {
      fallback++;
      fallbacksList.push({
        tractate: item.tractate,
        chapter: item.chapter,
        mishnaSegment: item.mishnaSegment
      });
    }
  });
});

const total = matched + fallback;
const successRate = total > 0 ? ((matched / total) * 100).toFixed(2) : 0;

console.log('\n========================================');
console.log('       MISHNA APP DOWNLOAD REPORT       ');
console.log('========================================');
console.log(`JSON Files Found:  ${files.length} / 63`);
console.log(`Matched Chunks:    ${matched}`);
console.log(`Fallback Blocks:   ${fallback}`);
console.log(`Success Rate:      ${successRate}%`);
console.log('========================================\n');

// Save fallback details to a report file
if (fallbacksList.length > 0) {
  fs.writeFileSync('fallback_report.json', JSON.stringify(fallbacksList, null, 2));
  console.log(`Fallback details saved to fallback_report.json\n`);
}
