const express = require('express');
const { z } = require('zod');
const transactionsDb = require('../db/transactionsDb');
const dashboardService = require('../services/dashboardService');
const notificationService = require('../services/notificationService');
const { ALL_CATEGORIES } = require('../config/constants');
const { requireAuth } = require('../middleware/auth');
const { parse, wrap } = require('../middleware/validate');

const router = express.Router();

const uuidSchema = z.string().uuid();
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const createTxSchema = z.object({
  kind: z.enum(['income', 'expense']),
  amount: z.coerce.number().finite().positive().max(1e9),
  category: z.enum(ALL_CATEGORIES),
  note: z.string().trim().max(200).optional(),
  occurred_on: dateSchema.optional(),
  source: z.enum(['manual', 'statement']).optional(),
});

const updateTxSchema = z.object({
  kind: z.enum(['income', 'expense']).optional(),
  amount: z.coerce.number().finite().positive().max(1e9).optional(),
  category: z.enum(ALL_CATEGORIES).optional(),
  note: z.string().trim().max(200).nullable().optional(),
  occurred_on: dateSchema.optional(),
});

const listQuerySchema = z.object({
  category: z.string().trim().max(40).optional(),
  period: z.enum(['7d', 'month', 'all']).optional(),
  kind: z.enum(['income', 'expense']).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

router.get(
  '/transactions',
  requireAuth,
  wrap(async (req, res) => {
    const q = parse(listQuerySchema, req.query);
    const rows = await transactionsDb.listTransactions(req.uid, q);
    res.json(rows);
  })
);

router.post(
  '/transactions',
  requireAuth,
  wrap(async (req, res) => {
    const body = parse(createTxSchema, req.body);
    const created = await transactionsDb.createTransaction(req.uid, body);
    if (created.kind === 'expense') {
      notificationService.checkAndNotifyBudgetAlerts(req.uid, [created.category]).catch(() => {});
    }
    res.status(201).json(created);
  })
);

async function handleUpdateTx(req, res) {
  const id = parse(uuidSchema, req.params.id);
  const body = parse(updateTxSchema, req.body);
  const updated = await transactionsDb.updateTransaction(req.uid, id, body);
  if (!updated) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }
  if (updated.kind === 'expense') {
    notificationService.checkAndNotifyBudgetAlerts(req.uid, [updated.category]).catch(() => {});
  }
  res.json(updated);
}

router.put('/transactions/:id', requireAuth, wrap(handleUpdateTx));
router.patch('/transactions/:id', requireAuth, wrap(handleUpdateTx));

router.delete(
  '/transactions/:id',
  requireAuth,
  wrap(async (req, res) => {
    const id = parse(uuidSchema, req.params.id);
    const deleted = await transactionsDb.deleteTransaction(req.uid, id);
    if (!deleted) return res.status(404).json({ error: 'Transaction not found.' });
    res.sendStatus(204);
  })
);

router.get(
  '/summary',
  requireAuth,
  wrap(async (req, res) => {
    const rows = await transactionsDb.getMonthlySummary(req.uid);
    res.json(rows);
  })
);

router.get(
  '/dashboard',
  requireAuth,
  wrap(async (req, res) => {
    const data = await dashboardService.getDashboardData(req.uid);
    res.json(data);
  })
);

module.exports = router;
