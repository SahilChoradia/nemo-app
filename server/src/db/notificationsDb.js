const { query } = require('./pool');

async function getNotificationPrefs(userId) {
  await query(
    `INSERT INTO notification_prefs (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const { rows } = await query(
    `SELECT user_id, budget_reminders, goal_reminders, spending_limit_alerts, monthly_summary, updated_at
     FROM notification_prefs
     WHERE user_id = $1`,
    [userId]
  );
  return rows[0];
}

async function upsertNotificationPrefs(userId, prefs) {
  const { rows } = await query(
    `INSERT INTO notification_prefs (
       user_id, budget_reminders, goal_reminders, spending_limit_alerts, monthly_summary, updated_at
     )
     VALUES (
       $1, COALESCE($2, true), COALESCE($3, true), COALESCE($4, true), COALESCE($5, true), now()
     )
     ON CONFLICT (user_id) DO UPDATE SET
       budget_reminders = COALESCE($2, notification_prefs.budget_reminders),
       goal_reminders = COALESCE($3, notification_prefs.goal_reminders),
       spending_limit_alerts = COALESCE($4, notification_prefs.spending_limit_alerts),
       monthly_summary = COALESCE($5, notification_prefs.monthly_summary),
       updated_at = now()
     RETURNING user_id, budget_reminders, goal_reminders, spending_limit_alerts, monthly_summary, updated_at`,
    [
      userId,
      prefs.budget_reminders ?? null,
      prefs.goal_reminders ?? null,
      prefs.spending_limit_alerts ?? null,
      prefs.monthly_summary ?? null,
    ]
  );
  return rows[0];
}

async function upsertPushToken(userId, { token, platform }) {
  const { rows } = await query(
    `INSERT INTO push_tokens (user_id, token, platform, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (user_id, token) DO UPDATE SET
       platform = COALESCE($3, push_tokens.platform),
       updated_at = now()
     RETURNING id, user_id, token, platform, created_at, updated_at`,
    [userId, token, platform || null]
  );
  return rows[0];
}

async function listPushTokens(userId) {
  const { rows } = await query(
    `SELECT id, token, platform FROM push_tokens WHERE user_id = $1`,
    [userId]
  );
  return rows;
}

module.exports = {
  getNotificationPrefs,
  upsertNotificationPrefs,
  upsertPushToken,
  listPushTokens,
};
