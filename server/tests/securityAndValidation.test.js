process.env.NODE_ENV = 'test';
require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');
const { query, closePool } = require('../src/db/pool');
const grokService = require('../src/services/grokService');
const statementService = require('../src/services/statementService');
const { PDF_UNREADABLE_ERROR } = require('../src/config/constants');

const app = createApp();
const createdEmails = [];

function uniqueEmail(tag) {
  const email = `test_${tag}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}@nemo.test`;
  createdEmails.push(email);
  return email;
}

test.after(async () => {
  if (createdEmails.length > 0) {
    await query('DELETE FROM users WHERE email = ANY($1::text[])', [createdEmails]).catch(() => {});
  }
  await closePool();
});

test('Auth validation enforces 8-12 char passwords and rejects unauthenticated access', async () => {
  const shortRes = await request(app).post('/auth/signup').send({
    email: uniqueEmail('short'),
    password: 'short',
    name: 'Test',
  });
  assert.equal(shortRes.status, 400);

  const longRes = await request(app).post('/auth/signup').send({
    email: uniqueEmail('long'),
    password: 'toolongpassword123',
    name: 'Test',
  });
  assert.equal(longRes.status, 400);

  const unauthTx = await request(app).get('/transactions');
  assert.equal(unauthTx.status, 401);

  const unauthProfile = await request(app).get('/profile');
  assert.equal(unauthProfile.status, 401);
});

test('IDOR protection prevents User B from reading, updating, or deleting User A resources', async () => {
  const signupA = await request(app).post('/auth/signup').send({
    email: uniqueEmail('userA'),
    password: 'Password1!',
    name: 'Alice',
  });
  assert.equal(signupA.status, 201);
  const tokenA = signupA.body.token;

  const signupB = await request(app).post('/auth/signup').send({
    email: uniqueEmail('userB'),
    password: 'Password2!',
    name: 'Bob',
  });
  assert.equal(signupB.status, 201);
  const tokenB = signupB.body.token;

  const txA = await request(app)
    .post('/transactions')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ kind: 'expense', amount: 42.5, category: 'Groceries', note: 'Apples' });
  assert.equal(txA.status, 201);

  const goalA = await request(app)
    .post('/goals')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ name: 'Bike', target: 500, saved: 100 });
  assert.equal(goalA.status, 201);

  const listB = await request(app)
    .get('/transactions')
    .set('Authorization', `Bearer ${tokenB}`);
  assert.equal(listB.status, 200);
  assert.equal(listB.body.length, 0);

  const updateB = await request(app)
    .put(`/transactions/${txA.body.id}`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ amount: 999 });
  assert.equal(updateB.status, 404);

  const deleteB = await request(app)
    .delete(`/transactions/${txA.body.id}`)
    .set('Authorization', `Bearer ${tokenB}`);
  assert.equal(deleteB.status, 404);

  const contributeB = await request(app)
    .post(`/goals/${goalA.body.id}/contribute`)
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ amount: 50 });
  assert.equal(contributeB.status, 404);
});

test('Statement upload rejects non-PDFs, spoofing without %PDF magic bytes, and empty PDFs', async () => {
  const signup = await request(app).post('/auth/signup').send({
    email: uniqueEmail('pdf'),
    password: 'Password3!',
    name: 'Carol',
  });
  const token = signup.body.token;

  const fakePdf = await request(app)
    .post('/statements/upload')
    .set('Authorization', `Bearer ${token}`)
    .attach('statement', Buffer.from('NOT A REAL PDF'), {
      filename: 'fake.pdf',
      contentType: 'application/pdf',
    });
  assert.equal(fakePdf.status, 400);

  const wrongMime = await request(app)
    .post('/statements/upload')
    .set('Authorization', `Bearer ${token}`)
    .attach('statement', Buffer.from('plain text'), {
      filename: 'notes.txt',
      contentType: 'text/plain',
    });
  assert.equal(wrongMime.status, 400);

  // Minimal PDF header without usable text
  const emptyPdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  await assert.rejects(
    () =>
      statementService.processStatementUpload(signup.body.user.id, {
        buffer: emptyPdf,
        mimetype: 'application/pdf',
        originalname: 'scanned.pdf',
        size: emptyPdf.length,
      }),
    (err) => err.status === 422 && err.message === PDF_UNREADABLE_ERROR
  );
});

test('Grok AI output validator drops malformed rows, enforces category whitelist, and deduplicates', () => {
  const raw = [
    { date: '2026-12-01', description: 'Whole Foods', amount: 85.5, type: 'expense', category: 'Groceries' },
    { date: '2026-12-01', description: 'Whole Foods', amount: 85.5, type: 'expense', category: 'Groceries' },
    { date: '2026-12-02', description: 'Bad Cat', amount: 20, type: 'expense', category: 'CryptoGambling' },
    { date: 'invalid-date', description: 'Bad Date', amount: 15, type: 'expense', category: 'Dining' },
    { date: '2026-12-03', description: 'Negative', amount: -10, type: 'expense', category: 'Dining' },
    { date: '2026-12-04', description: 'Acme Pay', amount: 3000, type: 'income', category: 'Salary' },
  ];

  const cleaned = grokService.validateAndDedupeStatementRows(raw);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].description, 'Whole Foods');
  assert.equal(cleaned[1].category, 'Salary');

  const plain = grokService.cleanChatReply('**Rent (1,500)**\n### Next steps\n* Track `spending`');
  assert.equal(plain.includes('*'), false);
  assert.equal(plain.includes('#'), false);
  assert.equal(plain.includes('`'), false);
});

test('CORS allowlist blocks unknown browser origins', async () => {
  const res = await request(app)
    .get('/health')
    .set('Origin', 'https://evil-attacker.example');
  assert.equal(res.status, 403);
});

test('End-to-end flow: onboarding, transaction CRUD, statement confirm, budgets, goals, and dashboard', async () => {
  const signup = await request(app).post('/auth/signup').send({
    email: uniqueEmail('e2e'),
    password: 'Password9!',
    name: 'Dana',
  });
  assert.equal(signup.status, 201);
  const token = signup.body.token;

  const putProfile = await request(app)
    .put('/profile')
    .set('Authorization', `Bearer ${token}`)
    .send({
      age_range: '25-34',
      employment: 'Full-time',
      monthly_income: 4000,
      budgets: { Groceries: 400, Subscriptions: 50 },
      onboarding_step: 4,
      onboarding_done: true,
    });
  assert.equal(putProfile.status, 200);
  assert.equal(putProfile.body.onboarding_done, true);

  const txCreate = await request(app)
    .post('/transactions')
    .set('Authorization', `Bearer ${token}`)
    .send({ kind: 'expense', amount: 100, category: 'Groceries', note: 'Market' });
  assert.equal(txCreate.status, 201);
  assert.equal(txCreate.body.source, 'manual');

  const txUpdate = await request(app)
    .put(`/transactions/${txCreate.body.id}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ amount: 120, note: 'Market updated' });
  assert.equal(txUpdate.status, 200);
  assert.equal(txUpdate.body.amount, 120);

  const confirm = await request(app)
    .post('/statements/confirm')
    .set('Authorization', `Bearer ${token}`)
    .send({
      rows: [
        { date: new Date().toISOString().slice(0, 10), description: 'StreamBox', amount: 30, type: 'expense', category: 'Subscriptions' },
        { date: new Date().toISOString().slice(0, 10), description: 'StreamBox', amount: 30, type: 'expense', category: 'Subscriptions' },
      ],
    });
  assert.equal(confirm.status, 201);
  assert.equal(confirm.body.savedCount, 2);
  assert.equal(confirm.body.summary.recurringSubscriptions.length, 1);

  const goalCreate = await request(app)
    .post('/goals')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Laptop', target: 1000, saved: 950 });
  assert.equal(goalCreate.status, 201);

  const contribute = await request(app)
    .post(`/goals/${goalCreate.body.id}/contribute`)
    .set('Authorization', `Bearer ${token}`)
    .send({ amount: 50 });
  assert.equal(contribute.status, 200);
  assert.equal(contribute.body.justReached, true);

  const dash = await request(app)
    .get('/dashboard')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(dash.status, 200);
  assert.equal(dash.body.actual.spent, 180);
  assert.equal(dash.body.estimate.isEstimate, true);
  assert.equal(dash.body.insights.overBudgetCategories[0].category, 'Subscriptions');
  assert.equal(dash.body.nemoMood, 'alert');
});

test('Voice endpoints reject missing or non-audio uploads and validate step', async () => {
  const signup = await request(app).post('/auth/signup').send({
    email: uniqueEmail('voice'),
    password: 'Password8!',
    name: 'Eli',
  });
  const token = signup.body.token;

  const badMime = await request(app)
    .post('/onboarding/voice-transcribe')
    .set('Authorization', `Bearer ${token}`)
    .field('step', '1')
    .attach('audio', Buffer.from('not audio'), {
      filename: 'bad.txt',
      contentType: 'text/plain',
    });
  assert.equal(badMime.status, 400);

  const missingFile = await request(app)
    .post('/voice/transcribe')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(missingFile.status, 400);
});
