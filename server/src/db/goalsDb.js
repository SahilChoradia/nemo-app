const { query } = require('./pool');

async function listGoals(userId) {
  const { rows } = await query(
    `SELECT id, user_id, name, target::float AS target, saved::float AS saved, created_at, updated_at
     FROM goals
     WHERE user_id = $1
     ORDER BY created_at ASC`,
    [userId]
  );
  return rows;
}

async function createGoal(userId, { name, target, saved = 0 }) {
  const { rows } = await query(
    `INSERT INTO goals (user_id, name, target, saved)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, name, target::float AS target, saved::float AS saved, created_at, updated_at`,
    [userId, name, target, saved]
  );
  return rows[0];
}

async function updateGoal(userId, goalId, data) {
  const { rows } = await query(
    `UPDATE goals
     SET name = COALESCE($3, name),
         target = COALESCE($4, target),
         saved = COALESCE($5, saved),
         updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, name, target::float AS target, saved::float AS saved, created_at, updated_at`,
    [goalId, userId, data.name ?? null, data.target ?? null, data.saved ?? null]
  );
  return rows[0] || null;
}

async function incrementGoalSaved(userId, goalId, delta) {
  const { rows } = await query(
    `UPDATE goals
     SET saved = GREATEST(0, saved + $3),
         updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, name, target::float AS target, saved::float AS saved, created_at, updated_at`,
    [goalId, userId, delta]
  );
  return rows[0] || null;
}

async function deleteGoal(userId, goalId) {
  const { rowCount } = await query(
    `DELETE FROM goals WHERE id = $1 AND user_id = $2`,
    [goalId, userId]
  );
  return rowCount > 0;
}

module.exports = {
  listGoals,
  createGoal,
  updateGoal,
  incrementGoalSaved,
  deleteGoal,
};
