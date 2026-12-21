const transactionsDb = require('../db/transactionsDb');
const budgetsDb = require('../db/budgetsDb');
const goalsDb = require('../db/goalsDb');
const profilesDb = require('../db/profilesDb');

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

async function getDashboardData(userId) {
  const [profile, summaryRows, budgets, goals, recentTransactions] = await Promise.all([
    profilesDb.getProfile(userId),
    transactionsDb.getMonthlySummary(userId),
    budgetsDb.listBudgets(userId),
    goalsDb.listGoals(userId),
    transactionsDb.listTransactions(userId, { period: 'month', limit: 15 }),
  ]);

  let txIncome = 0;
  let spent = 0;
  const spentByCategory = new Map();

  for (const row of summaryRows) {
    if (row.kind === 'income') {
      txIncome += Number(row.total) || 0;
    } else if (row.kind === 'expense') {
      const amt = Number(row.total) || 0;
      spent += amt;
      spentByCategory.set(row.category, (spentByCategory.get(row.category) || 0) + amt);
    }
  }

  const profileIncome = (Number(profile?.monthly_income) || 0) + (Number(profile?.extra_income) || 0);
  const income = txIncome > 0 ? txIncome : profileIncome;
  const leftThisMonth = income - spent;

  const now = new Date();
  const dayOfMonth = Math.max(now.getDate(), 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const projectedSpend = spent > 0 ? (spent / dayOfMonth) * daysInMonth : 0;

  const budgetMap = new Map(budgets.map((b) => [b.category, Number(b.monthly_limit) || 0]));
  const allCats = new Set([...spentByCategory.keys(), ...budgetMap.keys()]);

  const breakdown = Array.from(allCats)
    .map((category) => {
      const categorySpent = round2(spentByCategory.get(category) || 0);
      const limit = round2(budgetMap.get(category) || 0);
      return {
        category,
        spent: categorySpent,
        monthlyLimit: limit,
        remaining: limit > 0 ? round2(limit - categorySpent) : null,
        overBudget: limit > 0 && categorySpent > limit,
      };
    })
    .sort((a, b) => b.spent - a.spent);

  const largestExpense = breakdown.find((b) => b.spent > 0) || null;
  const overBudgetCategories = breakdown.filter((b) => b.overBudget);
  const subscriptionTotal = round2(spentByCategory.get('Subscriptions') || 0);
  const moneyLeftToSave = round2(Math.max(0, leftThisMonth));

  const anyGoalReached = goals.some((g) => Number(g.saved) >= Number(g.target) && Number(g.target) > 0);
  const totalBudget = Number(profile?.monthly_budget) || 0;
  const overTotalBudget = totalBudget > 0 && spent > totalBudget;

  let nemoMood = 'idle';
  if (overBudgetCategories.length > 0 || overTotalBudget || leftThisMonth < 0) {
    nemoMood = 'alert';
  } else if (anyGoalReached) {
    nemoMood = 'celebrating';
  }

  return {
    actual: {
      income: round2(income),
      transactionIncome: round2(txIncome),
      spent: round2(spent),
      leftThisMonth: round2(leftThisMonth),
      monthlyBudget: round2(totalBudget),
    },
    estimate: {
      projectedSpend: round2(projectedSpend),
      isEstimate: true,
      dayOfMonth,
      daysInMonth,
    },
    breakdown,
    insights: {
      largestExpense,
      overBudgetCategories,
      subscriptionTotal,
      moneyLeftToSave,
    },
    recentTransactions,
    goals,
    nemoMood,
  };
}

module.exports = { getDashboardData };
