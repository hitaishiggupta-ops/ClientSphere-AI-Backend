const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      clientId: user.clientId || null,
      tokenVersion: user.tokenVersion ?? 0,
      type: 'access',
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn || '15m' }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      tokenVersion: user.tokenVersion ?? 0,
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn || '7d' }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwt.secret);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwt.refreshSecret);
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Authentication token required' });
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      const msg = err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token';
      return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: msg });
    }

    if (payload.type !== 'access') {
      return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Invalid token type' });
    }

    const user = await User.findByPk(payload.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'User account not found or inactive' });
    }

    // Verify token_version so logout/password-change/revocation invalidates old JWTs immediately
    if (Number(payload.tokenVersion ?? 0) !== Number(user.tokenVersion ?? 0)) {
      return res.status(401).json({ success: false, code: 'TOKEN_REVOKED', message: 'Token has been revoked' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  authenticate,
};
