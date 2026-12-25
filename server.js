const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const SHAS_STRUCTURE = require('./shas_structure');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;

// Process Safety Listeners to prevent silent exits
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection:', reason);
});

app.use(helmet());
app.disable('x-powered-by');

const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'capacitor://localhost',
  'http://localhost'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { error: 'Too many requests from this IP' }
});

app.use('/api/', apiLimiter);
app.use(express.json());

const dbPath = path.join(__dirname, 'mishna.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('DB Error:', err.message);
  else console.log('Connected to mishna.db SQLite database.');
});

function formatMonthYear(dateString) {
  if (!dateString) return null;
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

app.get('/api/structure', (req, res) => {
  res.json(SHAS_STRUCTURE);
});

app.get('/api/mishna/:tractate/:chapter/:mishna', (req, res) => {
  const { tractate, chapter, mishna } = req.params;
  const chNum = Number(chapter);
  const mNum = Number(mishna);

  const queryBaseText = `
    SELECT hebrew_text 
    FROM mishna_text 
    WHERE tractate = ? AND chapter = ? AND mishna = ?
  `;

  const queryComments = `
    SELECT id, comment_index, status, hebrew_dh, hebrew_body, english_dh, english_body 
    FROM comments 
    WHERE tractate = ? AND chapter = ? AND mishna = ?
    ORDER BY comment_index ASC
  `;

  const queryProgress = `
    SELECT review_number, completed_at 
    FROM user_progress 
    WHERE tractate = ? AND chapter = ? AND mishna = ?
    ORDER BY review_number ASC
  `;

  const queryPrevCount = `
    SELECT COUNT(*) as count 
    FROM mishna_text 
    WHERE tractate = ? AND chapter = ?
  `;

  db.get(queryBaseText, [tractate, chNum, mNum], (errText, textRow) => {
    db.all(queryComments, [tractate, chNum, mNum], (errComments, comments) => {
      db.all(queryProgress, [tractate, chNum, mNum], (errProgress, progressRows) => {
        
        const reviews = { 1: null, 2: null, 3: null, 4: null };
        (progressRows || []).forEach(row => {
          reviews[row.review_number] = formatMonthYear(row.completed_at);
        });

        const prevCh = chNum - 1;
        if (prevCh >= 1) {
          db.get(queryPrevCount, [tractate, prevCh], (errPrev, prevRow) => {
            res.json({
              tractate,
              chapter: chNum,
              mishna: mNum,
              prevChapterMishnaCount: prevRow ? prevRow.count : 1,
              baseMishnaHebrew: textRow ? textRow.hebrew_text : null,
              comments: comments || [],
              reviews
            });
          });
        } else {
          res.json({
            tractate,
            chapter: chNum,
            mishna: mNum,
            prevChapterMishnaCount: 0,
            baseMishnaHebrew: textRow ? textRow.hebrew_text : null,
            comments: comments || [],
            reviews
          });
        }
      });
    });
  });
});

app.post('/api/progress/toggle', (req, res) => {
  const { tractate } = req.body;
  const chapter = parseInt(req.body.chapter, 10);
  const mishna = parseInt(req.body.mishna, 10);
  const review_number = parseInt(req.body.review_number, 10);

  if (!tractate || isNaN(chapter) || isNaN(mishna) || ![1, 2, 3, 4].includes(review_number)) {
    return res.status(400).json({ error: 'Invalid parameters' });
  }

  const checkQuery = `
    SELECT id FROM user_progress 
    WHERE tractate = ? AND chapter = ? AND mishna = ? AND review_number = ?
  `;

  db.get(checkQuery, [tractate, chapter, mishna, review_number], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });

    if (row) {
      db.run(`DELETE FROM user_progress WHERE id = ?`, [row.id], (delErr) => {
        if (delErr) return res.status(500).json({ error: delErr.message });
        res.json({ success: true, status: 'removed', review_number });
      });
    } else {
      const insertQuery = `
        INSERT INTO user_progress (tractate, chapter, mishna, review_number) 
        VALUES (?, ?, ?, ?)
      `;
      db.run(insertQuery, [tractate, chapter, mishna, review_number], function (insErr) {
        if (insErr) return res.status(500).json({ error: insErr.message });
        
        db.get(`SELECT completed_at FROM user_progress WHERE id = ?`, [this.lastID], (fErr, newRow) => {
          res.json({ 
            success: true, 
            status: 'completed', 
            review_number, 
            dateFormatted: formatMonthYear(newRow.completed_at) 
          });
        });
      });
    }
  });
});


// Serve static frontend files in production
app.use(express.static(path.join(__dirname, "client/dist")));
app.get("/{*splat}", (req, res, next) => {
  if (req.path.startsWith("/api")) return next();
  res.sendFile(path.join(__dirname, "client/dist", "index.html"));
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n🚀 Secure Mishna Server running at http://localhost:${PORT}`);
});

server.on('error', (err) => {
  console.error('Server Listener Error:', err);
});
