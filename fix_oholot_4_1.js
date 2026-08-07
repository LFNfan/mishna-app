const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const rawEnglishText = "שהוא עומד באויר—underneath the airspace of the sky, such as that it stands in the courtyard.";

// Split at en-dash/em-dash to get DH and Body
const dashMatch = rawEnglishText.match(/^([^\u2013\u2014\-]+)[\u2013\u2014\-]\s*(.*)/s);
const englishDH = dashMatch ? dashMatch[1].trim() : "שהוא עומד באויר";
const englishBody = dashMatch ? dashMatch[2].trim() : rawEnglishText.trim();

console.log('====================================================');
console.log('       MANUAL PATCH: OHOLOT 4:1 COMMENT #2         ');
console.log('====================================================');
console.log(`English DH   : ${englishDH}`);
console.log(`English Body : ${englishBody}\n`);

// 1. Update output/Oholot.json
const jsonPath = path.join(__dirname, 'output', 'Oholot.json');
if (fs.existsSync(jsonPath)) {
  const records = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  let updatedCount = 0;

  records.forEach(r => {
    if (r.tractate === 'Oholot' && r.chapter === 4 && r.mishnaSegment === 1 && r.chunkIndex === 2) {
      r.englishDH = englishDH;
      r.englishBody = englishBody;
      updatedCount++;
    }
  });

  fs.writeFileSync(jsonPath, JSON.stringify(records, null, 2), 'utf8');
  console.log(`✅ Updated ${updatedCount} record inside output/Oholot.json`);
} else {
  console.error(`❌ output/Oholot.json not found!`);
}

// 2. Update mishna.db
const dbPath = path.join(__dirname, 'mishna.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  const stmt = db.prepare(`
    UPDATE comments 
    SET english_dh = ?, english_body = ?
    WHERE tractate = 'Oholot' AND chapter = 4 AND mishna = 1 AND comment_index = 2
  `);

  stmt.run(englishDH, englishBody, function(err) {
    if (err) {
      console.error(`❌ DB Update Error: ${err.message}`);
    } else {
      console.log(`🎉 Successfully updated ${this.changes} row in mishna.db!`);
    }
  });

  stmt.finalize(() => db.close());
});
