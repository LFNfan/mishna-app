const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// English commentary blocks 4 and 5 from Sefaria for Mikvaot 1:4
const missingEnglishComments = [
  {
    dh: 'הקרובים לעיר ולדרך טמאים',
    body: 'for we are concerned lest he drank ritually impure [water] or filled them with a ritually impure utensil.'
  },
  {
    dh: 'שיהלכו רוב בני אדם',
    body: 'the caravans that go a distant path. For then they are ritually impure, lest one of them drank ritually impure water or filled up [water] with a ritually impure utensil.'
  }
];

function patchMikvaot() {
  const jsonPath = path.join(__dirname, 'output', 'Mikvaot.json');
  const dbPath = path.join(__dirname, 'mishna.db');

  if (!fs.existsSync(jsonPath)) {
    console.error('❌ Could not find output/Mikvaot.json');
    return;
  }

  // 1. Update JSON file
  const records = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  let patchCount = 0;
  records.forEach((r) => {
    if (r.tractate === 'Mikvaot' && r.chapter === 1 && r.mishnaSegment === 4) {
      if (r.chunkIndex === 4) {
        r.englishDH = missingEnglishComments[0].dh;
        r.englishBody = missingEnglishComments[0].body;
        patchCount++;
      } else if (r.chunkIndex === 5) {
        r.englishDH = missingEnglishComments[1].dh;
        r.englishBody = missingEnglishComments[1].body;
        patchCount++;
      }
    }
  });

  fs.writeFileSync(jsonPath, JSON.stringify(records, null, 2), 'utf8');
  console.log(`✅ Updated output/Mikvaot.json with ${patchCount} patched entries.`);

  // 2. Update mishna.db
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    const stmt = db.prepare(`
      UPDATE comments 
      SET english_dh = ?, english_body = ?
      WHERE tractate = 'Mikvaot' AND chapter = 1 AND mishna = 4 AND comment_index = ?
    `);

    stmt.run(missingEnglishComments[0].dh, missingEnglishComments[0].body, 4);
    stmt.run(missingEnglishComments[1].dh, missingEnglishComments[1].body, 5);

    stmt.finalize(() => {
      console.log('🎉 Database successfully updated for Mikvaot 1:4!');
      db.close();
    });
  });
}

patchMikvaot();
