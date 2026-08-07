const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const https = require('https');
const SHAS_STRUCTURE = require('./shas_structure');

const dbPath = path.join(__dirname, 'mishna.db');
const db = new sqlite3.Database(dbPath);

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

const sleep = ms => new Promise(res => setTimeout(res, ms));

async function main() {
  console.log('=== Initializing Table ===');
  
  await new Promise((resolve) => {
    db.run(`
      CREATE TABLE IF NOT EXISTS mishna_text (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tractate TEXT NOT NULL,
        chapter INTEGER NOT NULL,
        mishna INTEGER NOT NULL,
        hebrew_text TEXT NOT NULL,
        UNIQUE(tractate, chapter, mishna)
      )
    `, resolve);
  });

  console.log('=== Fetching Base Mishna Text from Sefaria ===');
  let totalSaved = 0;

  for (const seder of SHAS_STRUCTURE) {
    for (const tr of seder.tractates) {
      console.log(`\nFetching ${tr.id} (${tr.chapters} chapters)...`);
      
      for (let ch = 1; ch <= tr.chapters; ch++) {
        // Simple Sefaria API Endpoint
        const sefariaRef = `Mishnah_${tr.id}.${ch}`;
        const url = `https://www.sefaria.org/api/texts/${encodeURIComponent(sefariaRef)}?context=0`;

        try {
          const data = await fetchJSON(url);
          
          // Fallback check for Hebrew text array across potential Sefaria API fields
          let mishnayot = [];
          if (Array.isArray(data.he)) {
            mishnayot = data.he;
          } else if (Array.isArray(data.text)) {
            mishnayot = data.text;
          }

          if (mishnayot.length > 0) {
            await new Promise((resolve, reject) => {
              const stmt = db.prepare(`
                INSERT OR REPLACE INTO mishna_text (tractate, chapter, mishna, hebrew_text)
                VALUES (?, ?, ?, ?)
              `);

              mishnayot.forEach((mishnaHebrew, index) => {
                const textStr = Array.isArray(mishnaHebrew) ? mishnaHebrew.join(' ') : String(mishnaHebrew || '');
                // Remove HTML tags if present in Sefaria text
                const cleanText = textStr.replace(/<[^>]*>/g, '').trim();
                
                if (cleanText) {
                  stmt.run(tr.id, ch, index + 1, cleanText);
                  totalSaved++;
                }
              });

              stmt.finalize((err) => {
                if (err) reject(err);
                else resolve();
              });
            });
          }

          process.stdout.write(` Ch ${ch}/${tr.chapters} (${mishnayot.length} mishnayot) ✓ |`);
        } catch (err) {
          console.error(`\nFailed Ch ${ch} for ${tr.id}:`, err.message);
        }

        await sleep(80);
      }
    }
  }

  console.log(`\n\n🎉 SUCCESS! Inserted ${totalSaved} Mishnayot total.`);
  
  db.close((err) => {
    if (err) console.error('Close error:', err.message);
    else console.log('Database connection closed safely.');
  });
}

main();
