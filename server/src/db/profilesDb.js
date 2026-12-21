const { query } = require('./pool');

const PROFILE_SELECT = `
  u.id AS user_id,
  u.email,
  u.name,
  u.monthly_income::float AS monthly_income,
  p.age_range,
  p.employment,
  p.occupation,
  p.income_source,
  p.pay_frequency,
  COALESCE(p.extra_income, 0)::float AS extra_income,
  COALESCE(p.savings, 0)::float AS savings,
  COALESCE(p.debt, 0)::float AS debt,
  COALESCE(p.monthly_debt_payment, 0)::float AS monthly_debt_payment,
  COALESCE(p.monthly_budget, 0)::float AS monthly_budget,
  COALESCE(p.goals, '{}') AS goals,
  COALESCE(p.challenges, '{}') AS challenges,
  COALESCE(p.onboarding_step, 1) AS onboarding_step,
  COALESCE(p.onboarding_done, false) AS onboarding_done,
  p.statement_summary,
  p.updated_at
`;

async function getProfile(userId) {
  await query(
    `INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const { rows } = await query(
    `SELECT ${PROFILE_SELECT}
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function upsertProfile(userId, data) {
  if (data.name !== undefined || data.monthly_income !== undefined) {
    await query(
      `UPDATE users
       SET name = COALESCE($2, name),
           monthly_income = COALESCE($3, monthly_income)
       WHERE id = $1`,
      [
        userId,
        data.name !== undefined ? data.name : null,
        data.monthly_income !== undefined ? data.monthly_income : null,
      ]
    );
  }

  await query(
    `INSERT INTO profiles (
       user_id, age_range, employment, occupation, income_source, pay_frequency,
       extra_income, savings, debt, monthly_debt_payment, monthly_budget,
       goals, challenges, onboarding_step, onboarding_done, statement_summary, updated_at
     )
     VALUES (
       $1, $2, $3, $4, $5, $6,
       COALESCE($7::numeric, 0), COALESCE($8::numeric, 0), COALESCE($9::numeric, 0), COALESCE($10::numeric, 0), COALESCE($11::numeric, 0),
       COALESCE($12::text[], '{}'::text[]), COALESCE($13::text[], '{}'::text[]), COALESCE($14::int, 1), COALESCE($15::boolean, false), $16::jsonb, now()
     )
     ON CONFLICT (user_id) DO UPDATE SET
       age_range = COALESCE($2, profiles.age_range),
       employment = COALESCE($3, profiles.employment),
       occupation = COALESCE($4, profiles.occupation),
       income_source = COALESCE($5, profiles.income_source),
       pay_frequency = COALESCE($6, profiles.pay_frequency),
       extra_income = COALESCE($7::numeric, profiles.extra_income),
       savings = COALESCE($8::numeric, profiles.savings),
       debt = COALESCE($9::numeric, profiles.debt),
       monthly_debt_payment = COALESCE($10::numeric, profiles.monthly_debt_payment),
       monthly_budget = COALESCE($11::numeric, profiles.monthly_budget),
       goals = COALESCE($12::text[], profiles.goals),
       challenges = COALESCE($13::text[], profiles.challenges),
       onboarding_step = COALESCE($14::int, profiles.onboarding_step),
       onboarding_done = COALESCE($15::boolean, profiles.onboarding_done),
       statement_summary = COALESCE($16::jsonb, profiles.statement_summary),
       updated_at = now()`,
    [
      userId,
      data.age_range ?? null,
      data.employment ?? null,
      data.occupation ?? null,
      data.income_source ?? null,
      data.pay_frequency ?? null,
      data.extra_income ?? null,
      data.savings ?? null,
      data.debt ?? null,
      data.monthly_debt_payment ?? null,
      data.monthly_budget ?? null,
      data.goals ?? null,
      data.challenges ?? null,
      data.onboarding_step ?? null,
      data.onboarding_done ?? null,
      data.statement_summary ? JSON.stringify(data.statement_summary) : null,
    ]
  );

  return getProfile(userId);
}

module.exports = { getProfile, upsertProfile };
