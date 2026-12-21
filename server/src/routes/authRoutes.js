const express = require('express');
const { z } = require('zod');
const authService = require('../services/authService');
const usersDb = require('../db/usersDb');
const profilesDb = require('../db/profilesDb');
const { requireAuth } = require('../middleware/auth');
const { parse, wrap } = require('../middleware/validate');
const { strictAuthLimit } = require('../middleware/rateLimit');

const router = express.Router();

const signupSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(12),
  name: z.string().trim().min(1).max(60).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(12),
});

router.post(
  '/signup',
  strictAuthLimit,
  wrap(async (req, res) => {
    const body = parse(signupSchema, req.body);
    const result = await authService.signup(body);
    res.status(201).json(result);
  })
);

router.post(
  '/login',
  strictAuthLimit,
  wrap(async (req, res) => {
    const body = parse(loginSchema, req.body);
    const result = await authService.login(body);
    res.json(result);
  })
);

router.get(
  '/me',
  requireAuth,
  wrap(async (req, res) => {
    const [user, profile] = await Promise.all([
      usersDb.findUserById(req.uid),
      profilesDb.getProfile(req.uid),
    ]);
    if (!user) return res.status(401).json({ error: 'Please log in again.' });
    res.json({ user, profile });
  })
);

router.delete(
  '/account',
  requireAuth,
  strictAuthLimit,
  wrap(async (req, res) => {
    await usersDb.deleteUser(req.uid);
    res.sendStatus(204);
  })
);

module.exports = router;
