const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const statementService = require('../services/statementService');
const statementsDb = require('../db/statementsDb');
const { statementRowSchema } = require('../services/grokService');
const { requireAuth } = require('../middleware/auth');
const { parse, wrap } = require('../middleware/validate');
const { aiLimit } = require('../middleware/rateLimit');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (file.mimetype !== 'application/pdf') {
      const err = new Error('Only PDF files are allowed.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

const confirmSchema = z.object({
  statement_id: z.string().uuid().optional(),
  rows: z.array(statementRowSchema).min(1).max(500),
});

router.post(
  '/upload',
  requireAuth,
  aiLimit,
  upload.single('statement'),
  wrap(async (req, res) => {
    const preview = await statementService.processStatementUpload(req.uid, req.file);
    res.json(preview);
  })
);

router.post(
  '/confirm',
  requireAuth,
  wrap(async (req, res) => {
    const body = parse(confirmSchema, req.body);
    const result = await statementService.confirmStatementRows(req.uid, {
      statementId: body.statement_id,
      rows: body.rows,
    });
    res.status(201).json(result);
  })
);

router.get(
  '/',
  requireAuth,
  wrap(async (req, res) => {
    const rows = await statementsDb.listStatements(req.uid);
    res.json(rows);
  })
);

module.exports = router;
