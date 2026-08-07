const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = path.join(__dirname, 'mishna.db');
const outputDir = path.join(__dirname, 'output');

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log('Removed old mishna.db file.');
}

const db = new sqlite3.Database(dbPath);

console.log('=== Creating Database Schema ===');

db.serialize(() => {
  // 1. Comments Table
  db.run(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tractate TEXT NOT NULL,
      chapter INTEGER NOT NULL,
      mishna INTEGER NOT NULL,
      comment_index INTEGER NOT NULL,
      status TEXT NOT NULL,
      hebrew_dh TEXT,
      hebrew_body TEXT,
      english_dh TEXT,
      english_body TEXT
    );
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_comments_lookup 
    ON comments (tractate, chapter, mishna);
  `);

  // 2. User Progress Table (Chazarah Tracker)
  db.run(`
    CREATE TABLE IF NOT EXISTS user_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tractate TEXT NOT NULL,
      chapter INTEGER NOT NULL,
      mishna INTEGER NOT NULL,
      review_number INTEGER NOT NULL,
      completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(tractate, chapter, mishna, review_number)
    );
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_progress_lookup 
    ON user_progress (tractate, chapter, mishna);
  `, () => {
    console.log('Schema created successfully.\n');
    importAllData();
  });
});

function importAllData() {
  const files = fs.readdirSync(outputDir).filter(f => f.endsWith('.json'));
  console.log(`=== Importing ${files.length} JSON Files into mishna.db ===`);

  const stmt = db.prepare(`
    INSERT INTO comments (
      tractate, chapter, mishna, comment_index, status,
      hebrew_dh, hebrew_body, english_dh, english_body
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let totalInserted = 0;

  db.serialize(() => {
    db.run("BEGIN TRANSACTION");

    files.forEach(file => {
      const filePath = path.join(outputDir, file);
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

      data.forEach((item, index) => {
        const chapter = item.chapter ?? 1;
        const mishna = item.mishna ?? item.mishnaSegment ?? 1;
        const commentIndex = item.commentIndex ?? item.chunkIndex ?? (index + 1);
        const tractate = item.tractate || file.replace('.json', '');
        const status = item.status || 'matched';

        stmt.run(
          tractate,
          chapter,
          mishna,
          commentIndex,
          status,
          item.hebrewDH || '',
          item.hebrewBody || '',
          item.englishDH || '',
          item.englishBody || ''
        );
      });

      totalInserted += data.length;
      console.log(`Imported ${file.padEnd(20)}: ${data.length} comments`);
    });

    db.run("COMMIT", (err) => {
      if (err) {
        console.error("Error committing transaction:", err.message);
      } else {
        console.log(`\n🎉 SUCCESS! Database built successfully.`);
        console.log(`Total Records Inserted: ${totalInserted}`);
        console.log(`Database File Saved To: ${dbPath}\n`);
      }
      stmt.finalize();
      db.close();
    });
  });
}
