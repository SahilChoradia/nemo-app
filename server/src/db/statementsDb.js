const { query } = require('./pool');

async function createStatementRecord(userId, { status, filename, summary = null, rowCount = 0 }) {
  const { rows } = await query(
    `INSERT INTO statements (user_id, status, filename, summary, row_count)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, status, filename, summary, row_count, created_at`,
    [userId, status, filename, summary ? JSON.stringify(summary) : null, rowCount]
  );
  return rows[0];
}

async function updateStatementStatus(userId, statementId, { status, summary = null, rowCount }) {
  const { rows } = await query(
    `UPDATE statements
     SET status = $3,
         summary = COALESCE($4, summary),
         row_count = COALESCE($5, row_count)
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, status, filename, summary, row_count, created_at`,
    [statementId, userId, status, summary ? JSON.stringify(summary) : null, rowCount ?? null]
  );
  return rows[0] || null;
}

async function listStatements(userId) {
  const { rows } = await query(
    `SELECT id, status, filename, summary, row_count, created_at
     FROM statements
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 20`,
    [userId]
  );
  return rows;
}

module.exports = {
  createStatementRecord,
  updateStatementStatus,
  listStatements,
};
