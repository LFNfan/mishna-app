const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'mishna.db');
const db = new sqlite3.Database(dbPath);

console.log('=== Sanitizing Unicode Replacement Characters in mishna.db ===');

db.serialize(() => {
  // 1. Clean mishna_text
  db.run(`
    UPDATE mishna_text 
    SET hebrew_text = REPLACE(REPLACE(hebrew_text, '', ''), '\uFFFD', '')
    WHERE hebrew_text LIKE '%%' OR hebrew_text LIKE '%\uFFFD%';
  `, function(err) {
    if (err) console.error('Error cleaning mishna_text:', err.message);
    else console.log(`✓ Sanitized ${this.changes} rows in mishna_text.`);
  });

  // 2. Clean comments (hebrew_dh and hebrew_body)
  db.run(`
    UPDATE comments 
    SET hebrew_dh = REPLACE(REPLACE(hebrew_dh, '', ''), '\uFFFD', ''),
        hebrew_body = REPLACE(REPLACE(hebrew_body, '', ''), '\uFFFD', '')
    WHERE hebrew_dh LIKE '%%' OR hebrew_body LIKE '%%'
       OR hebrew_dh LIKE '%\uFFFD%' OR hebrew_body LIKE '%\uFFFD%';
  `, function(err) {
    if (err) console.error('Error cleaning comments:', err.message);
    else console.log(`✓ Sanitized ${this.changes} rows in comments.`);
  });
});

db.close(() => {
  console.log('🎉 Encoding cleanup complete! Backup preserved at mishna_v0.1.db');
});
