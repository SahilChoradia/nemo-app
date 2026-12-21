const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { globalLimit } = require('./middleware/rateLimit');
const { errorHandler } = require('./middleware/validate');
const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const budgetGoalRoutes = require('./routes/budgetGoalRoutes');
const statementRoutes = require('./routes/statementRoutes');
const chatRoutes = require('./routes/chatRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        // Native mobile fetch sends no Origin header; browser requests must match allowlist
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        const err = new Error('Not allowed by CORS');
        err.status = 403;
        return callback(err);
      },
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(globalLimit);

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.use('/auth', authRoutes);
  app.use('/', profileRoutes);
  app.use('/', transactionRoutes);
  app.use('/', budgetGoalRoutes);
  app.use('/statements', statementRoutes);
  app.use('/', chatRoutes);
  app.use('/notifications', notificationRoutes);

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
