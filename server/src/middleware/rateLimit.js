const rateLimit = require('express-rate-limit');

const isTest = process.env.NODE_ENV === 'test';

const globalLimit = rateLimit({
  windowMs: 60_000,
  limit: isTest ? 1000 : 180,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

const strictAuthLimit = rateLimit({
  windowMs: 60_000,
  limit: isTest ? 1000 : 12,
  message: { error: 'Too many attempts. Please wait a minute and try again.' },
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

const aiLimit = rateLimit({
  windowMs: 60_000,
  limit: isTest ? 1000 : 20,
  message: { error: 'Nemo is taking a short breather. Try again in a minute.' },
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

module.exports = { globalLimit, strictAuthLimit, aiLimit };
