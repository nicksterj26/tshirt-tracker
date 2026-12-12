const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Works with Railway internal, Railway public, and local Postgres URLs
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

// Auto-create table on startup
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shirts (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      size TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

// Get all entries
app.get('/api/shirts', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM shirts ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load entries' });
  }
});

// Add a new entry
app.post('/api/shirts', async (req, res) => {
  const { name, size, notes = '' } = req.body;
  if (!name || !size) {
    return res.status(400).json({ error: 'Name and size are required' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO shirts (name, size, notes) VALUES ($1, $2, $3) RETURNING *',
      [name.trim(), size, notes.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save entry' });
  }
});

// Update an entry's size or notes
app.put('/api/shirts/:id', async (req, res) => {
  const { id } = req.params;
  const { size, notes } = req.body;
  try {
    const result = await pool.query(
      'UPDATE shirts SET size = COALESCE($1, size), notes = COALESCE($2, notes) WHERE id = $3 RETURNING *',
      [size, notes, id]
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

// Delete an entry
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
