const express = require('express');
const { z } = require('zod');
const budgetsDb = require('../db/budgetsDb');
const goalsDb = require('../db/goalsDb');
const profilesDb = require('../db/profilesDb');
const transactionsDb = require('../db/transactionsDb');
const { EXPENSE_CATEGORIES } = require('../config/constants');
const { requireAuth } = require('../middleware/auth');
const { parse, wrap } = require('../middleware/validate');

const router = express.Router();
const uuidSchema = z.string().uuid();

const budgetItemSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  monthly_limit: z.coerce.number().finite().min(0).max(1e9),
});

const budgetsPutSchema = z.object({
  monthly_budget: z.coerce.number().finite().min(0).max(1e9).optional(),
  budgets: z.array(budgetItemSchema).max(20).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  monthly_limit: z.coerce.number().finite().min(0).max(1e9).optional(),
});

const goalCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  target: z.coerce.number().finite().positive().max(1e9),
  saved: z.coerce.number().finite().min(0).max(1e9).optional(),
});

const goalUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  target: z.coerce.number().finite().positive().max(1e9).optional(),
  saved: z.coerce.number().finite().min(0).max(1e9).optional(),
});

const contributeSchema = z.object({
  amount: z.coerce.number().finite().positive().max(1e9),
});

router.get(
  '/budgets',
  requireAuth,
  wrap(async (req, res) => {
    const [budgets, profile, summary] = await Promise.all([
      budgetsDb.listBudgets(req.uid),
      profilesDb.getProfile(req.uid),
      transactionsDb.getMonthlySummary(req.uid),
    ]);

    const spentMap = new Map();
    let totalSpent = 0;
    for (const row of summary) {
      if (row.kind === 'expense') {
        const amt = Number(row.total) || 0;
        spentMap.set(row.category, (spentMap.get(row.category) || 0) + amt);
        totalSpent += amt;
      }
    }

    const enriched = budgets.map((b) => {
      const spent = Math.round((spentMap.get(b.category) || 0) * 100) / 100;
      const remaining = Math.round((b.monthly_limit - spent) * 100) / 100;
      return { ...b, spent, remaining };
    });

    res.json({
      monthly_budget: Number(profile?.monthly_budget || 0),
      total_spent: Math.round(totalSpent * 100) / 100,
      budgets: enriched,
    });
  })
);

router.put(
  '/budgets',
  requireAuth,
  wrap(async (req, res) => {
    const body = parse(budgetsPutSchema, req.body);

    if (body.category !== undefined && body.monthly_limit !== undefined) {
      await budgetsDb.upsertBudget(req.uid, body.category, body.monthly_limit);
    }
    if (body.budgets && body.budgets.length > 0) {
      await budgetsDb.upsertBudgetsBulk(req.uid, body.budgets);
    }
    if (body.monthly_budget !== undefined) {
      await profilesDb.upsertProfile(req.uid, { monthly_budget: body.monthly_budget });
    }

    const [budgets, profile] = await Promise.all([
      budgetsDb.listBudgets(req.uid),
      profilesDb.getProfile(req.uid),
    ]);
    res.json({ monthly_budget: Number(profile?.monthly_budget || 0), budgets });
  })
);

router.delete(
  '/budgets/:id',
  requireAuth,
  wrap(async (req, res) => {
    const id = parse(uuidSchema, req.params.id);
    const ok = await budgetsDb.deleteBudget(req.uid, id);
    if (!ok) return res.status(404).json({ error: 'Budget not found.' });
    res.sendStatus(204);
  })
);

router.get(
  '/goals',
  requireAuth,
  wrap(async (req, res) => {
    const goals = await goalsDb.listGoals(req.uid);
    res.json(goals);
  })
);

router.post(
  '/goals',
  requireAuth,
  wrap(async (req, res) => {
    const body = parse(goalCreateSchema, req.body);
    const goal = await goalsDb.createGoal(req.uid, body);
    res.status(201).json(goal);
  })
);

router.put(
  '/goals/:id',
  requireAuth,
  wrap(async (req, res) => {
    const id = parse(uuidSchema, req.params.id);
    const body = parse(goalUpdateSchema, req.body);
    const updated = await goalsDb.updateGoal(req.uid, id, body);
    if (!updated) return res.status(404).json({ error: 'Goal not found.' });
    res.json(updated);
  })
);

router.post(
  '/goals/:id/contribute',
  requireAuth,
  wrap(async (req, res) => {
    const id = parse(uuidSchema, req.params.id);
    const body = parse(contributeSchema, req.body);
    const existingList = await goalsDb.listGoals(req.uid);
    const prev = existingList.find((g) => g.id === id);
    if (!prev) return res.status(404).json({ error: 'Goal not found.' });

    const updated = await goalsDb.incrementGoalSaved(req.uid, id, body.amount);
    const justReached = prev.saved < prev.target && updated.saved >= updated.target;
    res.json({ goal: updated, reached: updated.saved >= updated.target, justReached });
  })
);

router.delete(
  '/goals/:id',
  requireAuth,
  wrap(async (req, res) => {
    const id = parse(uuidSchema, req.params.id);
    const ok = await goalsDb.deleteGoal(req.uid, id);
    if (!ok) return res.status(404).json({ error: 'Goal not found.' });
    res.sendStatus(204);
  })
);

module.exports = router;
