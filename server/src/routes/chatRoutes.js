const express = require('express');
const { z } = require('zod');
const conversationsDb = require('../db/conversationsDb');
const profilesDb = require('../db/profilesDb');
const transactionsDb = require('../db/transactionsDb');
const budgetsDb = require('../db/budgetsDb');
const goalsDb = require('../db/goalsDb');
const grokService = require('../services/grokService');
const { requireAuth } = require('../middleware/auth');
const { parse, wrap } = require('../middleware/validate');
const { aiLimit } = require('../middleware/rateLimit');

const router = express.Router();
const uuidSchema = z.string().uuid();

const chatSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  conversation_id: uuidSchema.optional(),
});

router.get(
  '/conversations',
  requireAuth,
  wrap(async (req, res) => {
    const list = await conversationsDb.listConversations(req.uid);
    res.json(list);
  })
);

router.get(
  '/conversations/:id',
  requireAuth,
  wrap(async (req, res) => {
    const id = parse(uuidSchema, req.params.id);
    const owned = await conversationsDb.isConversationOwnedBy(req.uid, id);
    if (!owned) return res.status(404).json({ error: 'Conversation not found.' });
    const messages = await conversationsDb.getMessages(req.uid, id);
    res.json(messages);
  })
);

router.delete(
  '/conversations/:id',
  requireAuth,
  wrap(async (req, res) => {
    const id = parse(uuidSchema, req.params.id);
    const ok = await conversationsDb.deleteConversation(req.uid, id);
    if (!ok) return res.status(404).json({ error: 'Conversation not found.' });
    res.sendStatus(204);
  })
);

router.delete(
  '/conversations',
  requireAuth,
  wrap(async (req, res) => {
    await conversationsDb.deleteAllConversations(req.uid);
    res.sendStatus(204);
  })
);

router.post(
  '/chat',
  requireAuth,
  aiLimit,
  wrap(async (req, res) => {
    const body = parse(chatSchema, req.body);
    let cid = body.conversation_id;

    if (cid) {
      const owned = await conversationsDb.isConversationOwnedBy(req.uid, cid);
      if (!owned) return res.status(404).json({ error: 'Conversation not found.' });
    } else {
      const conv = await conversationsDb.createConversation(req.uid, body.message.slice(0, 48));
      cid = conv.id;
    }

    const [history, profile, summary, budgets, goals] = await Promise.all([
      conversationsDb.getRecentMessages(req.uid, cid, 10),
      profilesDb.getProfile(req.uid),
      transactionsDb.getMonthlySummary(req.uid),
      budgetsDb.listBudgets(req.uid),
      goalsDb.listGoals(req.uid),
    ]);

    const reply = await grokService.chatWithNemo({
      profile,
      summary,
      budgets,
      goals,
      history,
      message: body.message,
    });

    await conversationsDb.addExchange(cid, body.message, reply);
    res.json({ conversation_id: cid, reply });
  })
);

module.exports = router;
