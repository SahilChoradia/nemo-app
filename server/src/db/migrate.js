require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { getPool, closePool } = require('./pool');

async function migrate() {
  const schemaPath = path.join(__dirname, '..', '..', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const pool = getPool();
  await pool.query(sql);
  const { rows } = await pool.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
  );
  console.log('Migration complete. Tables:', rows.map((r) => r.tablename).join(', '));
}

if (require.main === module) {
  migrate()
    .then(() => closePool())
    .catch(async (err) => {
      console.error('Migration failed:', err.message);
      await closePool();
      process.exit(1);
    });
}

module.exports = { migrate };
