const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// English translations provided for comments 2 through 7
const customEnglish = [
  {
    dh: "את התיבה",
    body: "the ark which the Torah scroll is placed in, that is to say, we had a modest utensil which was despised by our sins And why is it brought to the city street? To say, we cried out in private in the synagogue and we were not answered; we will despise ourselves in public in the city street."
  },
  {
    dh: "אפר מקלה",
    body: "ashes from the burning, and because dust is called ashes, the Mishnah teaches, אפר מקלה – ashes from the roast (i.e. vegetable ashes) and because dust is called ashes, for here, it is necessary that they are ashes specifically in order that the Holy One, blessed be He remember the Binding of Isaac and be merciful [upon us]."
  },
  {
    dh: "על גבי התיבה",
    body: "because as it is written (Isaiah 63:9): “In all their troubles He was troubled, [and the angel of His Presence delivered them…].”"
  },
  {
    dh: "ובראש הנשיא וכו'",
    body: "But they themselves do not take, in order that they be even more embarrassed, since one who is embarrassed on his own is not the same as one who is embarrassed by others."
  },
  {
    dh: "דברי כבושים",
    body: "words that conquer the heart of a person to return him to the good."
  },
  {
    dh: "ובקבלה",
    body: "the words of the prophets."
  }
];

function updateTaanit21() {
  const dbPath = path.join(__dirname, 'mishna.db');
  const db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    // 1. Update SQLite DB for indexes 2 through 7
    const stmt = db.prepare(`
      UPDATE comments 
      SET english_dh = ?, english_body = ?
      WHERE tractate = 'Taanit' AND chapter = 2 AND mishna = 1 AND comment_index = ?
    `);

    customEnglish.forEach((item, i) => {
      const idx = i + 2; // indexes 2, 3, 4, 5, 6, 7
      stmt.run(item.dh, item.body, idx, function(err) {
        if (err) console.error(`❌ Error updating index ${idx}:`, err.message);
        else console.log(`✅ Updated mishna.db for Taanit 2:1 index ${idx}`);
      });
    });

    stmt.finalize(() => {
      console.log('\n🎉 mishna.db successfully updated for Taanit 2:1!');
      db.close();
    });
  });

  // 2. Update output/Taanit.json
  const jsonPath = path.join(__dirname, 'output', 'Taanit.json');
  if (fs.existsSync(jsonPath)) {
    const records = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

    records.forEach(r => {
      if (r.tractate === 'Taanit' && r.chapter === 2 && r.mishnaSegment === 1 && r.chunkIndex >= 2 && r.chunkIndex <= 7) {
        const item = customEnglish[r.chunkIndex - 2];
        r.englishDH = item.dh;
        r.englishBody = item.body;
      }
    });

    fs.writeFileSync(jsonPath, JSON.stringify(records, null, 2), 'utf8');
    console.log('💾 Updated output/Taanit.json with custom English translations');
  }
}

updateTaanit21();
