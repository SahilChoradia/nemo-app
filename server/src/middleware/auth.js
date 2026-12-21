const jwt = require('jsonwebtoken');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET must be configured');
  }
  return secret;
}

function signToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn: '7d' });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Please log in again.' });
  }
  try {
    const payload = jwt.verify(header.slice(7), getJwtSecret());
    if (!payload || !payload.sub) {
      return res.status(401).json({ error: 'Please log in again.' });
    }
    req.uid = payload.sub;
    return next();
  } catch {
    return res.status(401).json({ error: 'Please log in again.' });
  }
}

module.exports = { signToken, requireAuth };
