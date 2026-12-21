require('dotenv').config();
const bcrypt = require('bcryptjs');
const { getPool, closePool } = require('./src/db/pool');

async function seed() {
  const pool = getPool();
  const email = 'demo@nemo.app';
  const passHash = await bcrypt.hash('NemoDemo12', 12);

  const userRes = await pool.query(
    `INSERT INTO users (email, pass_hash, name, monthly_income)
     VALUES ($1, $2, 'Maya', 4800)
     ON CONFLICT (email) DO UPDATE SET
       name = 'Maya',
       monthly_income = 4800,
       pass_hash = $2
     RETURNING id`,
    [email, passHash]
  );
  const userId = userRes.rows[0].id;

  await pool.query(
    `INSERT INTO profiles (
       user_id, age_range, employment, occupation, income_source, pay_frequency,
       extra_income, savings, debt, monthly_debt_payment, monthly_budget,
       goals, challenges, onboarding_step, onboarding_done
     ) VALUES (
       $1, '25-34', 'Full-time', 'Product Designer', 'Primary salary', 'Monthly',
       350, 6200, 1800, 150, 3200,
       ARRAY['Emergency fund', 'Save for travel'],
       ARRAY['Dining out too often', 'Subscription creep'],
       4, true
     )
     ON CONFLICT (user_id) DO UPDATE SET
       age_range = EXCLUDED.age_range,
       employment = EXCLUDED.employment,
       occupation = EXCLUDED.occupation,
       income_source = EXCLUDED.income_source,
       pay_frequency = EXCLUDED.pay_frequency,
       extra_income = EXCLUDED.extra_income,
       savings = EXCLUDED.savings,
       debt = EXCLUDED.debt,
       monthly_debt_payment = EXCLUDED.monthly_debt_payment,
       monthly_budget = EXCLUDED.monthly_budget,
       goals = EXCLUDED.goals,
       challenges = EXCLUDED.challenges,
       onboarding_step = 4,
       onboarding_done = true,
       updated_at = now()`,
    [userId]
  );

  await pool.query(`DELETE FROM transactions WHERE user_id = $1`, [userId]);
  await pool.query(`DELETE FROM budgets WHERE user_id = $1`, [userId]);
  await pool.query(`DELETE FROM goals WHERE user_id = $1`, [userId]);
  await pool.query(`DELETE FROM conversations WHERE user_id = $1`, [userId]);

  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const d = (day) => `${ym}-${String(Math.min(day, Math.max(now.getDate(), 1))).padStart(2, '0')}`;

  const txs = [
    ['income', 4800, 'Salary', 'Monthly paycheck', d(1), 'manual'],
    ['income', 350, 'Other', 'Freelance design sprint', d(5), 'manual'],
    ['expense', 1450, 'Rent', 'Apartment rent', d(1), 'statement'],
    ['expense', 240, 'Groceries', 'Trader Joes & fresh market', d(3), 'statement'],
    ['expense', 185, 'Groceries', 'Weekly grocery run', d(9), 'manual'],
    ['expense', 95, 'Transport', 'Metro pass & fuel', d(4), 'statement'],
    ['expense', 140, 'Bills', 'Electricity & fiber internet', d(6), 'statement'],
    ['expense', 64, 'Subscriptions', 'Streaming + cloud storage', d(7), 'statement'],
    ['expense', 128, 'Dining', 'Weekend brunch & coffee', d(8), 'manual'],
    ['expense', 210, 'Shopping', 'Running shoes', d(10), 'manual'],
    ['expense', 55, 'Entertainment', 'Cinema tickets', d(11), 'manual'],
  ];

  for (const [kind, amount, category, note, occurredOn, source] of txs) {
    await pool.query(
      `INSERT INTO transactions (user_id, kind, amount, category, note, occurred_on, source)
       VALUES ($1, $2, $3, $4, $5, $6::date, $7)`,
      [userId, kind, amount, category, note, occurredOn, source]
    );
  }

  const budgets = [
    ['Rent', 1500],
    ['Groceries', 450],
    ['Transport', 180],
    ['Bills', 220],
    ['Subscriptions', 50],
    ['Shopping', 250],
    ['Dining', 200],
    ['Healthcare', 150],
    ['Entertainment', 200],
  ];

  for (const [category, limit] of budgets) {
    await pool.query(
      `INSERT INTO budgets (user_id, category, monthly_limit) VALUES ($1, $2, $3)`,
      [userId, category, limit]
    );
  }

  await pool.query(
    `INSERT INTO goals (user_id, name, target, saved)
     VALUES ($1, 'Emergency Fund', 5000, 4200), ($1, 'Japan Trip', 2400, 950)`,
    [userId]
  );

  await pool.query(
    `INSERT INTO notification_prefs (user_id, budget_reminders, goal_reminders, spending_limit_alerts, monthly_summary)
     VALUES ($1, true, true, true, true)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );

  const conv = await pool.query(
    `INSERT INTO conversations (user_id, title) VALUES ($1, 'Monthly check-in') RETURNING id`,
    [userId]
  );
  await pool.query(
    `INSERT INTO messages (conversation_id, role, content)
     VALUES
       ($1, 'user', 'How am I doing on subscriptions this month?'),
       ($1, 'assistant', 'You have spent ₹64 on Subscriptions against a ₹50 budget, so you are ₹14 over. Next step: review your recurring streaming and cloud tools to trim one unused plan.')`,
    [conv.rows[0].id]
  );

  console.log('Seed complete for demo@nemo.app (password: NemoDemo12)');
}

seed()
  .then(() => closePool())
  .catch(async (err) => {
    console.error('Seed failed:', err.message);
    await closePool();
    process.exit(1);
  });
