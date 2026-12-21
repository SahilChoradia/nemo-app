const { query, withTransaction } = require('./pool');

async function listTransactions(userId, { category, period = 'all', kind, limit = 200 } = {}) {
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (category && category !== 'All') {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (kind && (kind === 'income' || kind === 'expense')) {
    params.push(kind);
    conditions.push(`kind = $${params.length}`);
  }
  if (period === '7d') {
    conditions.push(`occurred_on >= CURRENT_DATE - INTERVAL '6 days'`);
  } else if (period === 'month') {
    conditions.push(`date_trunc('month', occurred_on) = date_trunc('month', CURRENT_DATE)`);
  }

  params.push(Math.min(Math.max(Number(limit) || 200, 1), 500));

  const { rows } = await query(
    `SELECT id, user_id, kind, amount::float AS amount, category, note,
            to_char(occurred_on, 'YYYY-MM-DD') AS occurred_on, source, created_at
     FROM transactions
     WHERE ${conditions.join(' AND ')}
     ORDER BY occurred_on DESC, created_at DESC
     LIMIT $${params.length}`,
    params
  );
  return rows;
}

async function createTransaction(userId, { kind, amount, category, note, occurred_on, source = 'manual' }) {
  const { rows } = await query(
    `INSERT INTO transactions (user_id, kind, amount, category, note, occurred_on, source)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE), $7)
     RETURNING id, user_id, kind, amount::float AS amount, category, note,
               to_char(occurred_on, 'YYYY-MM-DD') AS occurred_on, source, created_at`,
    [userId, kind, amount, category, note || null, occurred_on || null, source]
  );
  return rows[0];
}

async function createTransactionsBulk(userId, items, source = 'statement') {
  return withTransaction(async (client) => {
    const inserted = [];
    for (const item of items) {
      const { rows } = await client.query(
        `INSERT INTO transactions (user_id, kind, amount, category, note, occurred_on, source)
         VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE), $7)
         RETURNING id, user_id, kind, amount::float AS amount, category, note,
                   to_char(occurred_on, 'YYYY-MM-DD') AS occurred_on, source, created_at`,
        [
          userId,
          item.kind,
          item.amount,
          item.category,
          item.note || null,
          item.occurred_on || null,
          source,
        ]
      );
      inserted.push(rows[0]);
    }
    return inserted;
  });
}

async function updateTransaction(userId, txId, data) {
  const { rows } = await query(
    `UPDATE transactions
     SET kind = COALESCE($3, kind),
         amount = COALESCE($4, amount),
         category = COALESCE($5, category),
         note = CASE WHEN $6::boolean THEN $7 ELSE note END,
         occurred_on = COALESCE($8::date, occurred_on)
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, kind, amount::float AS amount, category, note,
               to_char(occurred_on, 'YYYY-MM-DD') AS occurred_on, source, created_at`,
    [
      txId,
      userId,
      data.kind ?? null,
      data.amount ?? null,
      data.category ?? null,
      data.note !== undefined,
      data.note ?? null,
      data.occurred_on ?? null,
    ]
  );
  return rows[0] || null;
}

async function deleteTransaction(userId, txId) {
  const { rowCount } = await query(
    `DELETE FROM transactions WHERE id = $1 AND user_id = $2`,
    [txId, userId]
  );
  return rowCount > 0;
}

async function getMonthlySummary(userId) {
  const { rows } = await query(
    `SELECT kind, category, SUM(amount)::float AS total, COUNT(*)::int AS count
     FROM transactions
     WHERE user_id = $1
       AND date_trunc('month', occurred_on) = date_trunc('month', CURRENT_DATE)
     GROUP BY kind, category
     ORDER BY total DESC`,
    [userId]
  );
  return rows;
}

async function getCategoryMonthSpent(userId, category) {
  const { rows } = await query(
    `SELECT COALESCE(SUM(amount), 0)::float AS total
     FROM transactions
     WHERE user_id = $1
       AND kind = 'expense'
       AND category = $2
       AND date_trunc('month', occurred_on) = date_trunc('month', CURRENT_DATE)`,
    [userId, category]
  );
  return rows[0]?.total || 0;
}

module.exports = {
  listTransactions,
  createTransaction,
  createTransactionsBulk,
  updateTransaction,
  deleteTransaction,
  getMonthlySummary,
  getCategoryMonthSpent,
};
