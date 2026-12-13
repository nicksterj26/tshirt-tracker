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
  { name: 'Nikko Jocson', size: 'M', qty: 1, notes: 'Organizer • nicksterj26@gmail.com' },
  { name: 'Dayana', size: 'M', qty: 1, notes: 'dayana.ortizgaribaldi@gmail.com' },
  { name: 'Tita Maisa', size: 'M', qty: 1, notes: 'isabel@yuvien.co' },
  { name: 'Jigger', size: 'M', qty: 1, notes: 'jiggerenriquez01@gmail.com' },
  { name: 'Jojo', size: 'M', qty: 1, notes: 'jojonrqz@gmail.com' },
  { name: 'Mayana Jocson', size: 'M', qty: 1, notes: '' },
  { name: 'Nicole Miner', size: 'M', qty: 1, notes: 'nicoleminer11@gmail.com' },
  { name: 'Nikko Jocson II', size: 'M', qty: 1, notes: '' },
  { name: 'Tita Carla', size: 'M', qty: 1, notes: 'Optional • carlanrqz@yahoo.com' },
  { name: 'Ygoy', size: 'M', qty: 1, notes: 'Optional • eric.salonga98@gmail.com' },
  { name: 'Erica', size: 'M', qty: 1, notes: 'Optional • ericasalonga319@gmail.com' },
  { name: 'Jello', size: 'M', qty: 1, notes: 'Optional • jellonrqz@gmail.com' },
  { name: 'Jaffy', size: 'M', qty: 1, notes: 'Optional • jrfenriquez@gmail.com' },
  { name: 'Ryan', size: 'M', qty: 1, notes: 'Optional • minerryan3@gmail.com' },
  { name: 'Tito Deck', size: 'M', qty: 1, notes: 'Optional • starsky52@yahoo.com' },
  { name: 'Katerina', size: 'M', qty: 1, notes: '' },
];

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shirts (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      size TEXT NOT NULL,
      qty INTEGER NOT NULL DEFAULT 1,
      notes TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Safely add qty column if table was created earlier without it
  await pool.query(`
    ALTER TABLE shirts ADD COLUMN IF NOT EXISTS qty INTEGER NOT NULL DEFAULT 1;
  `);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM shirts');
  if (rows[0].count === 0) {
    for (const m of INITIAL_MEMBERS) {
      await pool.query(
        'INSERT INTO shirts (name, size, qty, notes) VALUES ($1, $2, $3, $4)',
        [m.name, m.size, m.qty, m.notes]
      );
    }
    console.log(`Seeded ${INITIAL_MEMBERS.length} initial family members.`);
  }
}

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
  const { name, size, qty = 1, notes = '' } = req.body;
  if (!name || !size) {
    return res.status(400).json({ error: 'Name and size are required' });
  }
  const safeQty = Math.max(1, parseInt(qty, 10) || 1);
  try {
    const result = await pool.query(
      'INSERT INTO shirts (name, size, qty, notes) VALUES ($1, $2, $3, $4) RETURNING *',
      [name.trim(), size, safeQty, notes.trim()]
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
      [name, size, safeQty, notes, id]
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

initDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });
