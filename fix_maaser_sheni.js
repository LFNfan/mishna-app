const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'mishna.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // Update space to underscore
  db.run(`UPDATE comments SET tractate = 'Maaser_Sheni' WHERE tractate = 'Maaser Sheni'`, function(err) {
    if (err) {
      console.error('❌ Error updating DB:', err.message);
    } else {
      console.log(`✅ Updated ${this.changes} rows to 'Maaser_Sheni'`);
    }
  });

  // Verify counts in DB
  db.all(`SELECT tractate, COUNT(*) as count FROM comments WHERE tractate LIKE '%Maaser%' GROUP BY tractate`, [], (err, rows) => {
    if (err) {
      console.error('❌ Error querying DB:', err.message);
    } else {
      console.log('\n--- Database Verification ---');
      console.table(rows);
    }
    db.close();
  });
});
