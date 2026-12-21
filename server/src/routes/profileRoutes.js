const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const profilesDb = require('../db/profilesDb');
const budgetsDb = require('../db/budgetsDb');
const grokService = require('../services/grokService');
const { EXPENSE_CATEGORIES } = require('../config/constants');
const { requireAuth } = require('../middleware/auth');
const { parse, wrap } = require('../middleware/validate');
const { aiLimit } = require('../middleware/rateLimit');

const router = express.Router();

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const mime = (file.mimetype || '').toLowerCase();
    if (!mime.startsWith('audio/') && mime !== 'video/mp4') {
      const err = new Error('Only audio files are allowed.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  age_range: z.string().trim().max(30).optional(),
  employment: z.string().trim().max(40).optional(),
  occupation: z.string().trim().max(60).optional(),
  monthly_income: z.coerce.number().finite().min(0).max(1e9).optional(),
  income_source: z.string().trim().max(60).optional(),
  pay_frequency: z.string().trim().max(30).optional(),
  extra_income: z.coerce.number().finite().min(0).max(1e9).optional(),
  savings: z.coerce.number().finite().min(0).max(1e9).optional(),
  debt: z.coerce.number().finite().min(0).max(1e9).optional(),
  monthly_debt_payment: z.coerce.number().finite().min(0).max(1e9).optional(),
  monthly_budget: z.coerce.number().finite().min(0).max(1e9).optional(),
  goals: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
  challenges: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
  onboarding_step: z.coerce.number().int().min(1).max(4).optional(),
  onboarding_done: z.boolean().optional(),
  budgets: z
    .record(z.enum(EXPENSE_CATEGORIES), z.coerce.number().finite().min(0).max(1e9))
    .optional(),
});

const voiceParseSchema = z.object({
  step: z.coerce.number().int().min(1).max(4),
  transcript: z.string().trim().min(1).max(2000),
});

router.get(
  '/profile',
  requireAuth,
  wrap(async (req, res) => {
    const profile = await profilesDb.getProfile(req.uid);
    res.json(profile);
  })
);

router.put(
  '/profile',
  requireAuth,
  wrap(async (req, res) => {
    const body = parse(profileUpdateSchema, req.body);
    const { budgets, ...profileFields } = body;

    if (budgets && Object.keys(budgets).length > 0) {
      const entries = Object.entries(budgets).map(([category, monthly_limit]) => ({
        category,
        monthly_limit,
      }));
      await budgetsDb.upsertBudgetsBulk(req.uid, entries);
      if (profileFields.monthly_budget === undefined) {
        profileFields.monthly_budget = entries.reduce((sum, b) => sum + b.monthly_limit, 0);
      }
    }

    const updated = await profilesDb.upsertProfile(req.uid, profileFields);
    res.json(updated);
  })
);

router.post(
  '/onboarding/voice-parse',
  requireAuth,
  aiLimit,
  wrap(async (req, res) => {
    const body = parse(voiceParseSchema, req.body);
    const parsed = await grokService.parseVoiceOnboarding(body.step, body.transcript);
    res.json({ step: body.step, fields: parsed });
  })
);

router.post(
  '/onboarding/voice-transcribe',
  requireAuth,
  aiLimit,
  audioUpload.single('audio'),
  wrap(async (req, res) => {
    if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.buffer.length < 100) {
      const err = new Error('Please record a short voice message first.');
      err.status = 400;
      throw err;
    }
    const { step } = parse(z.object({ step: z.coerce.number().int().min(1).max(4) }), req.body);
    const transcript = await grokService.transcribeAudioBuffer(
      req.file.buffer,
      req.file.originalname || 'voice.m4a',
      req.file.mimetype || 'audio/m4a'
    );
    const fields = await grokService.parseVoiceOnboarding(step, transcript);
    res.json({ transcript, step, fields });
  })
);

router.post(
  '/voice/transcribe',
  requireAuth,
  aiLimit,
  audioUpload.single('audio'),
  wrap(async (req, res) => {
    if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.buffer.length < 100) {
      const err = new Error('Please record a short voice message first.');
      err.status = 400;
      throw err;
    }
    const transcript = await grokService.transcribeAudioBuffer(
      req.file.buffer,
      req.file.originalname || 'voice.m4a',
      req.file.mimetype || 'audio/m4a'
    );
    res.json({ transcript });
  })
);

module.exports = router;
