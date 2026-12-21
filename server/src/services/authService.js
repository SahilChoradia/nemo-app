const bcrypt = require('bcryptjs');
const usersDb = require('../db/usersDb');
const profilesDb = require('../db/profilesDb');
const { signToken } = require('../middleware/auth');

async function signup({ email, password, name }) {
  const passHash = await bcrypt.hash(password, 12);
  const user = await usersDb.createUser({ email, passHash, name });
  if (!user) {
    const err = new Error('Email already in use.');
    err.status = 409;
    throw err;
  }
  const profile = await profilesDb.getProfile(user.id);
  return {
    token: signToken(user.id),
    user: { id: user.id, email: user.email, name: user.name },
    profile,
  };
}

async function login({ email, password }) {
  const user = await usersDb.findUserByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.pass_hash))) {
    const err = new Error('Wrong email or password.');
    err.status = 401;
    throw err;
  }
  const profile = await profilesDb.getProfile(user.id);
  return {
    token: signToken(user.id),
    user: { id: user.id, email: user.email, name: user.name },
    profile,
  };
}

module.exports = { signup, login };
