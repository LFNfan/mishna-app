const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'mishna.db');
const db = new sqlite3.Database(dbPath);

console.log('====================================================');
console.log('      EXPORTING FULL DATABASE GAPS TO CSV           ');
console.log('====================================================\n');

db.serialize(() => {
  // 1. Export Mishnayot with ZERO Bartenura Commentary
  db.all(`
    SELECT mt.tractate, mt.chapter, mt.mishna
    FROM mishna_text mt
    LEFT JOIN comments c 
      ON mt.tractate = c.tractate 
     AND mt.chapter = c.chapter 
     AND mt.mishna = c.mishna
    WHERE c.id IS NULL
    ORDER BY mt.tractate, mt.chapter, mt.mishna
  `, (err, zeroCommRows) => {
    if (err) return console.error('Error fetching zero commentary:', err.message);

    const zeroCommFile = path.join(__dirname, 'missing_bartenura_gaps.csv');
    const header = 'Tractate,Chapter,Mishna,Ref\n';
    const rows = zeroCommRows.map(r => {
      const ref = `${r.tractate}.${r.chapter}.${r.mishna}`;
      return `"${r.tractate}",${r.chapter},${r.mishna},"${ref}"`;
    }).join('\n');

    fs.writeFileSync(zeroCommFile, header + rows);
    console.log(`✅ Exported ${zeroCommRows.length} zero-commentary gaps to: missing_bartenura_gaps.csv`);
  });

  // 2. Export Comments with Hebrew BUT Missing/Empty English
  db.all(`
    SELECT c.tractate, c.chapter, c.mishna, c.comment_index, c.hebrew_dh
    FROM comments c
    WHERE (c.english_body IS NULL OR TRIM(c.english_body) = '' OR c.english_body = '(No English translation available)')
      AND (c.hebrew_body IS NOT NULL AND TRIM(c.hebrew_body) != '')
    ORDER BY c.tractate, c.chapter, c.mishna, c.comment_index
  `, (err, missingEngRows) => {
    if (err) return console.error('Error fetching missing English:', err.message);

    const missingEngFile = path.join(__dirname, 'missing_english_gaps.csv');
    const header = 'Tractate,Chapter,Mishna,CommentIndex,HebrewDH,Ref\n';
    const rows = missingEngRows.map(r => {
      // Clean quotes out of Hebrew DH for safe CSV formatting
      const cleanDh = (r.hebrew_dh || '').replace(/"/g, '""');
      const ref = `${r.tractate}.${r.chapter}.${r.mishna}`;
      return `"${r.tractate}",${r.chapter},${r.mishna},${r.comment_index},"${cleanDh}","${ref}"`;
    }).join('\n');

    fs.writeFileSync(missingEngFile, header + rows);
    console.log(`✅ Exported ${missingEngRows.length} untranslated comment gaps to: missing_english_gaps.csv`);
  });
});

db.close(() => {
  console.log('\n====================================================');
  console.log(' 🎉 CSV Export Complete! Ready for Google Sheets.');
  console.log('====================================================\n');
});
