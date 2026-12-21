const { query, withTransaction } = require('./pool');

async function listBudgets(userId) {
  const { rows } = await query(
    `SELECT id, user_id, category, monthly_limit::float AS monthly_limit, created_at, updated_at
     FROM budgets
     WHERE user_id = $1
     ORDER BY category ASC`,
    [userId]
  );
  return rows;
}

async function upsertBudget(userId, category, monthlyLimit) {
  const { rows } = await query(
    `INSERT INTO budgets (user_id, category, monthly_limit, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (user_id, category) DO UPDATE SET
       monthly_limit = $3,
       updated_at = now()
     RETURNING id, user_id, category, monthly_limit::float AS monthly_limit, created_at, updated_at`,
    [userId, category, monthlyLimit]
  );
  return rows[0];
}

async function upsertBudgetsBulk(userId, items) {
  return withTransaction(async (client) => {
    const out = [];
    for (const item of items) {
      const { rows } = await client.query(
        `INSERT INTO budgets (user_id, category, monthly_limit, updated_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (user_id, category) DO UPDATE SET
           monthly_limit = $3,
           updated_at = now()
         RETURNING id, user_id, category, monthly_limit::float AS monthly_limit, created_at, updated_at`,
        [userId, item.category, item.monthly_limit]
      );
      out.push(rows[0]);
    }
    return out;
  });
}

async function deleteBudget(userId, budgetId) {
  const { rowCount } = await query(
    `DELETE FROM budgets WHERE id = $1 AND user_id = $2`,
    [budgetId, userId]
  );
  return rowCount > 0;
}

module.exports = {
  listBudgets,
  upsertBudget,
  upsertBudgetsBulk,
  deleteBudget,
};
