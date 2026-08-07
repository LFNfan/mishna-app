const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const jsonPath = path.join(__dirname, 'output', 'Tahorot.json');
const dbPath = path.join(__dirname, 'mishna.db');

if (!fs.existsSync(jsonPath)) {
  console.error(`❌ Could not find Tahorot.json at: ${jsonPath}`);
  process.exit(1);
}

const records = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const db = new sqlite3.Database(dbPath);

console.log(`====================================================`);
console.log(` Importing ${records.length} records from output/Tahorot.json `);
console.log(`====================================================\n`);

db.serialize(() => {
  // Clear old Tahorot entries
  db.run(`DELETE FROM comments WHERE tractate = 'Tahorot'`, (err) => {
    if (err) return console.error('Error clearing old comments:', err.message);
    console.log('🧹 Cleared existing Tahorot comments from mishna.db');
  });

  const stmt = db.prepare(`
    INSERT INTO comments (tractate, chapter, mishna, comment_index, status, hebrew_dh, hebrew_body, english_dh, english_body)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  records.forEach((r) => {
    stmt.run(
      r.tractate || 'Tahorot',
      r.chapter,
      r.mishnaSegment,
      r.chunkIndex || 1,
      r.status || 'succeeded',
      r.hebrewDH || '',
      r.hebrewBody || '',
      r.englishDH || '',
      r.englishBody || ''
    );
  });

  stmt.finalize(() => {
    console.log(`\n✅ Successfully updated mishna.db with ${records.length} comments!`);
    db.close();
  });
});
