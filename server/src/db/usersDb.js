const { query, withTransaction } = require('./pool');

async function createUser({ email, passHash, name }) {
  return withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO users (email, pass_hash, name)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, name, monthly_income, created_at`,
      [email.toLowerCase(), passHash, name || null]
    );
    const user = res.rows[0];
    if (!user) return null;

    await client.query(
      `INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [user.id]
    );
    await client.query(
      `INSERT INTO notification_prefs (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [user.id]
    );
    return user;
  });
}

async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, email, pass_hash, name, monthly_income, created_at
     FROM users
     WHERE email = $1`,
    [email.toLowerCase()]
  );
  return rows[0] || null;
}

async function findUserById(userId) {
  const { rows } = await query(
    `SELECT id, email, name, monthly_income::float AS monthly_income, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function updateUser(userId, { name, monthlyIncome }) {
  const { rows } = await query(
    `UPDATE users
     SET name = COALESCE($2, name),
         monthly_income = COALESCE($3, monthly_income)
     WHERE id = $1
     RETURNING id, email, name, monthly_income::float AS monthly_income, created_at`,
    [userId, name !== undefined ? name : null, monthlyIncome !== undefined ? monthlyIncome : null]
  );
  return rows[0] || null;
}

async function deleteUser(userId) {
  const { rowCount } = await query(`DELETE FROM users WHERE id = $1`, [userId]);
  return rowCount > 0;
}

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
  updateUser,
  deleteUser,
};
