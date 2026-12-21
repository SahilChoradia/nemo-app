const { PDFParse } = require('pdf-parse');
const { PDF_UNREADABLE_ERROR } = require('../config/constants');
const grokService = require('./grokService');
const statementsDb = require('../db/statementsDb');
const transactionsDb = require('../db/transactionsDb');
const profilesDb = require('../db/profilesDb');
const notificationService = require('./notificationService');

function hasPdfMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  return buffer.subarray(0, 4).toString('ascii') === '%PDF';
}

async function extractTextFromPdfBuffer(buffer) {
  let parser;
  try {
    parser = new PDFParse({ data: new Uint8Array(buffer) });
    const result = await parser.getText();
    return typeof result?.text === 'string' ? result.text.trim() : '';
  } finally {
    if (parser && typeof parser.destroy === 'function') {
      await parser.destroy().catch(() => {});
    }
  }
}

function buildStatementSummary(rows) {
  let income = 0;
  let expenses = 0;
  const byCategory = new Map();
  const recurringTracker = new Map();

  for (const row of rows) {
    const amt = Number(row.amount) || 0;
    if (row.type === 'income') {
      income += amt;
    } else {
      expenses += amt;
      byCategory.set(row.category, (byCategory.get(row.category) || 0) + amt);
    }

    const descKey = row.description.toLowerCase().trim();
    if (row.type === 'expense') {
      const current = recurringTracker.get(descKey) || {
        description: row.description,
        category: row.category,
        count: 0,
        total: 0,
      };
      current.count += 1;
      current.total += amt;
      recurringTracker.set(descKey, current);
    }
  }

  const topCategories = Array.from(byCategory.entries())
    .map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const recurringSubscriptions = Array.from(recurringTracker.values())
    .filter((item) => item.category === 'Subscriptions' || item.count >= 2)
    .map((item) => ({
      description: item.description,
      category: item.category,
      occurrences: item.count,
      averageAmount: Math.round((item.total / item.count) * 100) / 100,
    }));

  return {
    income: Math.round(income * 100) / 100,
    expenses: Math.round(expenses * 100) / 100,
    topCategories,
    recurringSubscriptions,
    rowCount: rows.length,
  };
}

async function processStatementUpload(userId, file, opts = {}) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    const err = new Error('Please upload a PDF file.');
    err.status = 400;
    throw err;
  }

  if (file.mimetype !== 'application/pdf' || !hasPdfMagicBytes(file.buffer)) {
    const err = new Error('Only valid PDF files are accepted.');
    err.status = 400;
    throw err;
  }

  let extractedText = '';
  try {
    extractedText = await extractTextFromPdfBuffer(file.buffer);
  } catch {
    extractedText = '';
  }

  const usableChars = extractedText.replace(/\s+/g, '');
  if (usableChars.length < 20) {
    await statementsDb.createStatementRecord(userId, {
      status: 'failed',
      filename: file.originalname || 'statement.pdf',
      rowCount: 0,
    });
    const err = new Error(PDF_UNREADABLE_ERROR);
    err.status = 422;
    err.exposeMessage = PDF_UNREADABLE_ERROR;
    throw err;
  }

  const rows = await grokService.parseStatementText(extractedText, opts);
  const record = await statementsDb.createStatementRecord(userId, {
    status: 'preview',
    filename: file.originalname || 'statement.pdf',
    rowCount: rows.length,
  });

  return {
    statement_id: record.id,
    filename: record.filename,
    size: file.size || file.buffer.length,
    rows,
  };
}

async function confirmStatementRows(userId, { statementId, rows }) {
  const txItems = rows.map((row) => ({
    kind: row.type,
    amount: row.amount,
    category: row.category,
    note: row.description,
    occurred_on: row.date,
  }));

  const inserted = await transactionsDb.createTransactionsBulk(userId, txItems, 'statement');
  const summary = buildStatementSummary(rows);

  if (statementId) {
    await statementsDb.updateStatementStatus(userId, statementId, {
      status: 'confirmed',
      summary,
      rowCount: inserted.length,
    });
  } else {
    await statementsDb.createStatementRecord(userId, {
      status: 'confirmed',
      filename: 'confirmed-statement.pdf',
      summary,
      rowCount: inserted.length,
    });
  }

  const currentProfile = await profilesDb.getProfile(userId);
  const mergedProfile = await profilesDb.upsertProfile(userId, {
    monthly_income:
      currentProfile && currentProfile.monthly_income > 0
        ? undefined
        : summary.income > 0
          ? summary.income
          : undefined,
    statement_summary: summary,
  });

  const touchedCategories = [...new Set(rows.filter((r) => r.type === 'expense').map((r) => r.category))];
  await notificationService.checkAndNotifyBudgetAlerts(userId, touchedCategories).catch(() => {});

  return {
    savedCount: inserted.length,
    summary,
    profile: mergedProfile,
  };
}

module.exports = {
  hasPdfMagicBytes,
  extractTextFromPdfBuffer,
  buildStatementSummary,
  processStatementUpload,
  confirmStatementRows,
};
