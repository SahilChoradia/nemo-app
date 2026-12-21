const multer = require('multer');

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const err = new Error('Invalid input');
    err.status = 400;
    throw err;
  }
  return result.data;
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'PDF file must be 5 MB or smaller.' });
    }
    return res.status(400).json({ error: 'Invalid file upload.' });
  }
  const status = err.status || 500;
  if (status >= 500) {
    console.error(err.message);
  }
  if (err.exposeMessage && status < 500) {
    return res.status(status).json({ error: err.exposeMessage });
  }
  if (status === 400) {
    return res.status(400).json({ error: 'Check your input.' });
  }
  if (status < 500 && err.message) {
    return res.status(status).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Something went wrong.' });
}

module.exports = { parse, wrap, errorHandler };
