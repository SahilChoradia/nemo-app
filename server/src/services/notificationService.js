const notificationsDb = require('../db/notificationsDb');
const budgetsDb = require('../db/budgetsDb');
const transactionsDb = require('../db/transactionsDb');
const profilesDb = require('../db/profilesDb');

const EXPO_PUSH_URL = 'https://exp.push.host/--/api/v2/push/send';

async function sendExpoPush(tokens, { title, body, data }, fetchImpl = fetch) {
  const validTokens = tokens
    .map((t) => t.token)
    .filter((token) => typeof token === 'string' && token.startsWith('ExponentPushToken['));

  if (!validTokens.length) return { sent: 0 };

  const messages = validTokens.map((to) => ({
    to,
    sound: 'default',
    title,
    body,
    data,
  }));

  const res = await fetchImpl(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) return { sent: 0 };
  return { sent: messages.length };
}

async function checkAndNotifyBudgetAlerts(userId, categories = [], fetchImpl = fetch) {
  const prefs = await notificationsDb.getNotificationPrefs(userId);
  if (!prefs?.spending_limit_alerts) return { triggered: false };

  const tokens = await notificationsDb.listPushTokens(userId);
  if (!tokens.length) return { triggered: false };

  const budgets = await budgetsDb.listBudgets(userId);
  const budgetMap = new Map(budgets.map((b) => [b.category, Number(b.monthly_limit) || 0]));

  let triggered = false;
  for (const category of categories) {
    const limit = budgetMap.get(category);
    if (!limit || limit <= 0) continue;
    const spent = await transactionsDb.getCategoryMonthSpent(userId, category);
    if (spent >= limit) {
      triggered = true;
      await sendExpoPush(
        tokens,
        {
          title: `Nemo alert: ${category} limit reached`,
          body: `You've spent ₹${Math.round(spent).toLocaleString('en-IN')} of your ₹${Math.round(limit).toLocaleString('en-IN')} ${category} budget this month.`,
          data: { screen: 'Budgets', category },
        },
        fetchImpl
      );
    }
  }

  return { triggered };
}

async function sendMonthlySummaryNotification(userId, fetchImpl = fetch) {
  const prefs = await notificationsDb.getNotificationPrefs(userId);
  if (!prefs?.monthly_summary) return { sent: 0, skipped: true };

  const [tokens, summaryRows, profile] = await Promise.all([
    notificationsDb.listPushTokens(userId),
    transactionsDb.getMonthlySummary(userId),
    profilesDb.getProfile(userId),
  ]);

  if (!tokens.length) return { sent: 0 };

  const spent = summaryRows
    .filter((r) => r.kind === 'expense')
    .reduce((acc, r) => acc + (Number(r.total) || 0), 0);
  const txIncome = summaryRows
    .filter((r) => r.kind === 'income')
    .reduce((acc, r) => acc + (Number(r.total) || 0), 0);
  const income = txIncome > 0 ? txIncome : Number(profile?.monthly_income || 0);
  const left = income - spent;

  return sendExpoPush(
    tokens,
    {
      title: 'Your Nemo monthly summary',
      body: `Spent ₹${Math.round(spent).toLocaleString('en-IN')} this month. Left: ₹${Math.round(left).toLocaleString('en-IN')}.`,
      data: { screen: 'Home' },
    },
    fetchImpl
  );
}

module.exports = {
  sendExpoPush,
  checkAndNotifyBudgetAlerts,
  sendMonthlySummaryNotification,
};
