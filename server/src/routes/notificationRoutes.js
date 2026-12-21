const express = require('express');
const { z } = require('zod');
const notificationsDb = require('../db/notificationsDb');
const notificationService = require('../services/notificationService');
const { requireAuth } = require('../middleware/auth');
const { parse, wrap } = require('../middleware/validate');

const router = express.Router();

const prefsSchema = z.object({
  budget_reminders: z.boolean().optional(),
  goal_reminders: z.boolean().optional(),
  spending_limit_alerts: z.boolean().optional(),
  monthly_summary: z.boolean().optional(),
});

const tokenSchema = z.object({
  token: z.string().trim().min(10).max(250),
  platform: z.string().trim().max(20).optional(),
});

router.get(
  '/prefs',
  requireAuth,
  wrap(async (req, res) => {
    const prefs = await notificationsDb.getNotificationPrefs(req.uid);
    res.json(prefs);
  })
);

router.put(
  '/prefs',
  requireAuth,
  wrap(async (req, res) => {
    const body = parse(prefsSchema, req.body);
    const updated = await notificationsDb.upsertNotificationPrefs(req.uid, body);
    res.json(updated);
  })
);

router.post(
  '/push-token',
  requireAuth,
  wrap(async (req, res) => {
    const body = parse(tokenSchema, req.body);
    const saved = await notificationsDb.upsertPushToken(req.uid, body);
    res.status(201).json(saved);
  })
);

router.post(
  '/test-summary',
  requireAuth,
  wrap(async (req, res) => {
    const result = await notificationService.sendMonthlySummaryNotification(req.uid);
    res.json(result);
  })
);

module.exports = router;
