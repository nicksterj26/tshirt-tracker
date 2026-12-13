const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const dbUrl = process.env.DATABASE_URL || '';
const isLocalOrInternal =
  !dbUrl ||
  dbUrl.includes('localhost') ||
  dbUrl.includes('127.0.0.1') ||
  dbUrl.includes('railway.internal');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: isLocalOrInternal ? false : { rejectUnauthorized: false },
});

const INITIAL_MEMBERS = [
  { name: 'Nikko Jocson', size: '', qty: 1, notes: 'Organizer • nicksterj26@gmail.com' },
  { name: 'Dayana', size: '', qty: 1, notes: 'dayana.ortizgaribaldi@gmail.com' },
  { name: 'Tita Maisa', size: '', qty: 1, notes: 'isabel@yuvien.co' },
  { name: 'Jigger', size: '', qty: 1, notes: 'jiggerenriquez01@gmail.com' },
  { name: 'Jojo', size: '', qty: 1, notes: 'jojonrqz@gmail.com' },
  { name: 'Mayana Jocson', size: '', qty: 1, notes: '' },
  { name: 'Nicole Miner', size: '', qty: 1, notes: 'nicoleminer11@gmail.com' },
  { name: 'Nikko Jocson II', size: '', qty: 1, notes: '' },
  { name: 'Tita Carla', size: '', qty: 1, notes: 'Optional • carlanrqz@yahoo.com' },
  { name: 'Ygoy', size: '', qty: 1, notes: 'Optional • eric.salonga98@gmail.com' },
  { name: 'Erica', size: '', qty: 1, notes: 'Optional • ericasalonga319@gmail.com' },
  { name: 'Jello', size: '', qty: 1, notes: 'Optional • jellonrqz@gmail.com' },
  { name: 'Jaffy', size: '', qty: 1, notes: 'Optional • jrfenriquez@gmail.com' },
  { name: 'Ryan', size: '', qty: 1, notes: 'Optional • minerryan3@gmail.com' },
  { name: 'Tito Deck', size: '', qty: 1, notes: 'Optional • starsky52@yahoo.com' },
  { name: 'Katerina', size: '', qty: 1, notes: '' },
];

const INITIAL_CLUES = [
  { name: 'Nikki', fact: 'Only has one kidney after having to give up the other one.' },
  { name: 'Dayana', fact: 'Knows their favorite TV shows, movies, and songs by heart—and can recite entire episodes line for line.' },
  { name: 'Mama Ana', fact: 'Was a bartender at a top restaurant in the Philippines at 18 years old.' },
  { name: 'Tito Jojo', fact: 'Was once sent to buy patola (sponge gourd) and came home with a cucumber. After being told it was wrong, they went back to exchange it—and came back with another cucumber… three times in a row.' },
  { name: 'Nikko', fact: 'Almost became the face of Jollibee as a kid, and later performed in stage plays to help pay for part of their family home.' },
  { name: 'Tita Carla', fact: 'Once played a "Lucky 8" bingo game where the first 8 numbers called didn\'t match a single square on their card.' },
  { name: 'Jigger', fact: 'Accidentally had boiling water spilled on their head and face as a kid by a former relative.' },
  { name: 'Tito Deck', fact: 'Had to pause college in their 3rd year to support the family—juggling jobs at Bench, Jollibee, and Pizza Hut (where they met their spouse!) while working their way through school, before eventually landing a job in another country.' },
  { name: 'Tita Esa', fact: 'Spent 21 years at Pizza Hut—rising from crew member all the way to Restaurant General Manager (skipping Assistant Manager 1!)—before migrating overseas, working as a house cleaner, studying nursing, and becoming a Recreational Activity Officer in aged care.' },
  { name: 'Ygoy', fact: 'Has worked 17 jobs in their entire life (starting at a young age too!)—and even held down 4 jobs at the exact same time.' },
  { name: 'Katerina', fact: 'Started talking at around 5 years old—and never stopped after that.' },
  { name: 'Tito Francis', fact: 'Was the President of CUE, the drama club at La Salle Greenhills.' },
  { name: 'Ryan', fact: 'Is a youth leader at church.' },
  { name: 'Jello', fact: 'When they were 3, they rode their bike into a swimming pool thinking they were Kick Buttowski.' },
];

async function initDB() {
  // 1. T-Shirt Tracker table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shirts (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      size TEXT NOT NULL DEFAULT '',
      qty INTEGER NOT NULL DEFAULT 1,
      notes TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await pool.query(`ALTER TABLE shirts ADD COLUMN IF NOT EXISTS qty INTEGER NOT NULL DEFAULT 1;`);

  const shirtCount = await pool.query('SELECT COUNT(*)::int AS count FROM shirts');
  if (shirtCount.rows[0].count === 0) {
    for (const m of INITIAL_MEMBERS) {
      await pool.query(
        'INSERT INTO shirts (name, size, qty, notes) VALUES ($1, $2, $3, $4)',
        [m.name, m.size, m.qty, m.notes]
      );
    }
    console.log(`Seeded ${INITIAL_MEMBERS.length} initial family members.`);
  } else {
    // One-time reset if every row is still the old pre-loaded default 'M'
    const nonM = await pool.query("SELECT COUNT(*)::int AS count FROM shirts WHERE size != 'M'");
    if (nonM.rows[0].count === 0) {
      await pool.query("UPDATE shirts SET size = ''");
      console.log('Cleared old default M sizes to blank.');
    }
  }

  // 2. Ice Breaker Clues table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS clues (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      fact TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);

  const clueCount = await pool.query('SELECT COUNT(*)::int AS count FROM clues');
  if (clueCount.rows[0].count === 0) {
    for (let i = 0; i < INITIAL_CLUES.length; i++) {
      await pool.query(
        'INSERT INTO clues (name, fact, sort_order) VALUES ($1, $2, $3)',
        [INITIAL_CLUES[i].name, INITIAL_CLUES[i].fact, i]
      );
    }
    console.log(`Seeded ${INITIAL_CLUES.length} initial ice breaker clues.`);
  }
}

// --- T-SHIRT API ---
app.get('/api/shirts', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM shirts ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load entries' });
  }
});

app.post('/api/shirts', async (req, res) => {
  const { name, size = '', qty = 1, notes = '' } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }
  const safeQty = Math.max(1, parseInt(qty, 10) || 1);
  try {
    const result = await pool.query(
      'INSERT INTO shirts (name, size, qty, notes) VALUES ($1, $2, $3, $4) RETURNING *',
      [name.trim(), String(size).trim(), safeQty, String(notes).trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save entry' });
  }
});

app.put('/api/shirts/:id', async (req, res) => {
  const { id } = req.params;
  const { name, size, qty, notes } = req.body;
  const safeQty = qty !== undefined ? Math.max(1, parseInt(qty, 10) || 1) : null;
  try {
    const result = await pool.query(
      `UPDATE shirts
       SET name = COALESCE($1, name),
           size = COALESCE($2, size),
           qty = COALESCE($3, qty),
           notes = COALESCE($4, notes)
       WHERE id = $5
       RETURNING *`,
      [
        name !== undefined ? name : null,
        size !== undefined ? size : null,
        safeQty,
        notes !== undefined ? notes : null,
        id,
      ]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Entry not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update entry' });
  }
});

app.delete('/api/shirts/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM shirts WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete entry' });
  }
});

// --- ICE BREAKER CLUES API ---
app.get('/api/clues', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, fact FROM clues ORDER BY sort_order ASC, id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load clues' });
  }
});

app.put('/api/clues', async (req, res) => {
  const { clues } = req.body;
  if (!Array.isArray(clues) || clues.length === 0) {
    return res.status(400).json({ error: 'At least one clue is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM clues');
    const saved = [];
    for (let i = 0; i < clues.length; i++) {
      const name = String(clues[i].name || '').trim();
      const fact = String(clues[i].fact || '').trim();
      if (!name || !fact) continue;
      const result = await client.query(
        'INSERT INTO clues (name, fact, sort_order) VALUES ($1, $2, $3) RETURNING id, name, fact',
        [name, fact, i]
      );
      saved.push(result.rows[0]);
    }
    await client.query('COMMIT');
    res.json(saved);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Failed to save clues' });
  } finally {
    client.release();
  }
});

initDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });
